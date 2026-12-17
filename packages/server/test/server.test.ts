import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from 'colyseus.js';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';

let port = 0;
let shutdown: () => Promise<void>;
let launcherHits: any[] = [];

beforeAll(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bushel-bell-'));
  // A fake launcher that records results.
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', c => (body += c));
    req.on('end', () => {
      launcherHits.push({ url: req.url, headers: req.headers, body: JSON.parse(body || '{}') });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ratings: [] }));
    });
  });
  await new Promise<void>(r => fake.listen(0, r));
  Object.assign(config, { devAuth: true, dataDir: dir, pace: 40 });
  Object.assign(config.launcher, { apiUrl: `http://127.0.0.1:${(fake.address() as any).port}`, resultSecret: 'test-secret' });
  const { Outbox } = await import('../src/outbox.js');
  const ob = await import('../src/outbox.js');
  // rebind the shared outbox to the test settings
  Object.assign((ob.outbox as any).opts, { dataDir: dir, apiUrl: config.launcher.apiUrl, secret: 'test-secret' });
  (ob.outbox as any).dir = path.join(dir, 'outbox');
  await ob.outbox.start(200);
  void Outbox;
  const { createApp } = await import('../src/app.js');
  const { gameServer } = createApp();
  port = 30000 + Math.floor(Math.random() * 20000);
  await gameServer.listen(port);
  shutdown = async () => { ob.outbox.stop(); await gameServer.gracefullyShutdown(false); fake.close(); };
});

afterAll(async () => { await shutdown?.(); });

function client(name: string) {
  const c = new Client(`ws://127.0.0.1:${port}`);
  c.auth.token = `dev:${name}`;
  return c;
}

/** Trades simply, like a beginner: ring when it can, take any offer it can match, otherwise shout its smallest group plus the Bear. */
function autoplay(room: Room, onView?: (t: any) => void) {
  let key = '';
  room.onMessage('error', () => {});
  room.onMessage('table', (t: any) => {
    onView?.(t);
    const v = t.view;
    if (!v || t.status !== 'playing' || v.over || t.you === null) return;
    let a: any = null;
    if (v.phase === 'corner' && v.dealer === t.you) a = { t: 'deal' };
    else if (v.phase === 'open') {
      const mine = v.myOffer?.length ?? 0;
      const other = v.players.findIndex((p: any, i: number) => i !== t.you && p.offer > 0 && p.offer <= mine);
      if (v.myCorner) a = { t: 'ring' };
      else if (mine && other >= 0) a = { t: 'take', seat: other };
      else if (!mine) {
        const cnt: Record<string, number[]> = {};
        for (const c of v.hand) (cnt[c.c] ??= []).push(c.id);
        const groups = Object.entries(cnt).filter(([k]) => k !== 'bull' && k !== 'bear').sort((x, y) => y[1].length - x[1].length);
        const junk = groups.length > 1 ? groups[groups.length - 1][1] : groups[0][1].slice(0, 1);
        const ids = [...junk.slice(0, 4), ...(cnt.bear ?? [])].slice(0, 4);
        a = { t: 'offer', ids };
      }
    }
    if (!a) return;
    const k = JSON.stringify([a, v.round, v.tradeN, v.fxN]);
    if (k === key) return;
    key = k;
    room.send('act', a);
  });
}

const quiet = (r: Room) => { for (const t of ['chat', 'chatHistory', 'ratings', 'result']) r.onMessage(t, () => {}); };

describe('table room', () => {
  it('rejects players without a token', async () => {
    const c = new Client(`ws://127.0.0.1:${port}`);
    await expect(c.create('table', {})).rejects.toBeTruthy();
  });

  it('plays a ranked game between two people and a bot, keeps hands secret from watchers, and reports the result', async () => {
    const errors: string[] = [];
    let leaked = false;
    let lastA: any = null;
    let traded = false;
    const a = await client('Ana').create('table', { quickLadder: 'exchange', settings: { players: 3 } });
    autoplay(a, t => { lastA = t; const v = t.view; if (v && JSON.stringify(v.players).includes('"hand"')) leaked = true; if (v?.fx?.some((f: any) => f.type === 'trade' && (f.a === t.you || f.b === t.you))) traded = true; });
    const b = await client('Ben').joinById(a.roomId);
    autoplay(b);
    [a, b].forEach(r => { quiet(r); r.onMessage('error', (e: string) => errors.push(e)); });
    // A watcher (Watch button or a TV) gets the trading floor but never a hand, and isn't a seat.
    const cy = await client('Cy').joinById(a.roomId, { spectate: true });
    quiet(cy);
    let cyHand = false; let cySeat: any = 'unset';
    cy.onMessage('table', (t: any) => { cySeat = t.you; if (t.view?.hand) cyHand = true; });
    const done = new Promise<any>(res => a.onMessage('result', res));
    await new Promise(r => setTimeout(r, 200));
    expect(lastA.hostId).toBe('dev-ana');
    b.send('start'); // not host: ignored
    await new Promise(r => setTimeout(r, 100));
    expect(errors).toContain('Only the host can do that');
    a.send('start');
    const result = await done;
    expect(result.ranked).toBe(true);
    expect(result.ladder).toBe('exchange');
    expect(result.rules).toEqual({ deck: 'modern', bullBear: true, target: 500 });
    expect(result.seats).toHaveLength(3);
    expect(result.seats.every((s: any) => typeof s.finalCash === 'number' && typeof s.stats.points === 'number')).toBe(true);
    expect(result.seats.filter((s: any) => s.bot)).toHaveLength(1);
    expect(result.seats.find((s: any) => s.playerId === 'dev-ben')).toBeTruthy();
    expect(result.seats.filter((s: any) => s.place === 1)).toHaveLength(1);
    expect(Math.max(...result.seats.map((s: any) => s.stats.points))).toBeGreaterThanOrEqual(500);
    expect(result.rounds).toBeGreaterThan(1);
    expect(leaked).toBe(false);
    expect(cySeat).toBe(null);
    expect(cyHand).toBe(false);
    expect(result.seats).toHaveLength(3);
    expect(traded).toBe(true);
    // A late joiner is turned away: the game has started.
    await expect(client('Dot').joinById(a.roomId)).rejects.toBeTruthy();
    for (let i = 0; i < 50 && !launcherHits.length; i++) await new Promise(r => setTimeout(r, 100));
    const hit = launcherHits.find(h => h.url === '/v1/matches');
    expect(hit.body.matchId).toBe(result.matchId);
    expect(hit.headers['idempotency-key']).toBe(result.matchId);
    expect(hit.headers['x-game-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    await Promise.all([a.leave(), b.leave()]);
  }, 180000);

  it('plays a short 1904-deck game against four bots of mixed levels', async () => {
    const a = await client('Dee').create('table', { settings: { deck: 'classic', target: 250, players: 5, name: 'Family exchange' }, botLevel: 'mix' });
    quiet(a);
    let view: any = null;
    autoplay(a, t => { if (t.view) view = t.view; });
    const done = new Promise<any>(res => a.onMessage('result', res));
    await new Promise(r => setTimeout(r, 100));
    a.send('start');
    const result = await done;
    expect(result.ranked).toBe(false);
    expect(result.rules).toMatchObject({ deck: 'classic', bullBear: false, target: 250 });
    expect(result.seats).toHaveLength(5);
    expect(result.seats.filter((s: any) => s.bot)).toHaveLength(4);
    expect(result.seats.filter((s: any) => s.place === 1)).toHaveLength(1);
    expect(view.players.every((p: any) => typeof p.cards === 'number')).toBe(true);
    expect(view.crops.every((k: string) => ['wheat', 'barley', 'corn', 'rye', 'oats', 'hay', 'flax'].includes(k))).toBe(true);
    expect(view.hand).toBeTruthy();
    await a.leave();
  }, 180000);

  it('voice tokens are refused to players who are not seated', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/voice-token`, { method: 'POST', headers: { authorization: 'Bearer dev:Zed', 'content-type': 'application/json' }, body: JSON.stringify({ room: 'table:nope' }) });
    expect([403, 503]).toContain(res.status);
  });
});
