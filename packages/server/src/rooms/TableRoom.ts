import { Room, updateLobby, type Client, type AuthContext } from '@colyseus/core';
import {
  BOT_LEVELS, LADDERS, MIN_PLAYERS, OPEN_DELAY, createGame, deal, ladderFor, maxPlayers, offer, ring, rulesSummary, sanitizeTable, step, tick, trade, viewFor, withdraw,
  type BotLevel, type GameState, type LadderId, type TableSettings,
} from '@bushel/rules';
import { randomUUID } from 'node:crypto';
import { verifyPlayerToken, type Player } from '../auth.js';
import { config } from '../config.js';
import { outbox, type DeliveryReply } from '../outbox.js';
import { seatRegistry } from '../registry.js';
import { buildResult } from '../results.js';

const BOT_NAMES = ['June', 'Walt', 'Rosie', 'Hank', 'Mabel', 'Earl', 'Dot', 'Clem', 'Ada', 'Gus'];
/** Pause after a corner before the next deal, unless the dealer deals sooner. */
const NEXT_HAND_MS = 12000;
const TICK_MS = 100;
// A dropped player's seat waits 5 minutes before a bot covers it (Cade, 2026-12-17; Game-Launcher docs/COUCH.md).
const RECONNECT_SECONDS = 300;
// Watchers (a friend's Watch button, or a paired TV): they see the trading floor, never a hand.
const MAX_SPECTATORS = 30;

interface Seat {
  id: string;
  name: string;
  bot: boolean;
  level: BotLevel;
  sessionId: string | null;
  connected: boolean;
  /** A bot is playing for this person (they left or were kicked). */
  autopilot: boolean;
  left: boolean;
}

interface ChatLine { at: number; id: string; name: string; text: string; sys?: boolean }

export interface TableMeta {
  name: string;
  ladder: string | null;
  ranked: boolean;
  status: 'waiting' | 'playing' | 'over';
  players: number;
  seated: { name: string; bot: boolean }[];
  host: string;
  summary: string[];
  round: number;
  target: number;
  deck: string;
  quick: boolean;
}

export interface CreateOptions { settings?: Partial<TableSettings>; quickLadder?: string; botLevel?: BotLevel | 'mix' }

/** What a seated player can send with 'act'. */
export type Action =
  | { t: 'offer'; ids: number[] }
  | { t: 'withdraw' }
  | { t: 'take'; seat: number; ids?: number[] }
  | { t: 'ring' }
  | { t: 'deal' };

const LEVELS = [1, 2, 3, 4];
const asLevel = (v: unknown): BotLevel | null => (LEVELS.includes(Number(v)) ? (Number(v) as BotLevel) : null);

export class TableRoom extends Room {
  settings!: TableSettings;
  seats: Seat[] = [];
  spectators = new Map<string, Player>();
  hostId = '';
  status: TableMeta['status'] = 'waiting';
  game: GameState | null = null;
  nextDealAt = 0;
  private loop: ReturnType<typeof setInterval> | null = null;
  matchId = '';
  chat: ChatLine[] = [];
  kicked = new Set<string>();
  private lastMeta = '';
  botLevel: BotLevel | 'mix' = 2;
  quick = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private finished = false;
  private lastChat = new Map<string, number>();
  private onDelivered = (r: DeliveryReply) => { if (r.matchId === this.matchId) this.broadcast('ratings', r); };

  onCreate(options: CreateOptions) {
    const q = options.quickLadder && options.quickLadder in LADDERS ? (options.quickLadder as LadderId) : null;
    if (q) {
      const want = Math.round(Number(options.settings?.players));
      const players = want >= MIN_PLAYERS && want <= maxPlayers('modern') ? want : LADDERS[q].players;
      this.settings = { deck: 'modern', bullBear: true, target: 500, name: `${LADDERS[q].label} quick match`, players, ranked: true };
    } else this.settings = sanitizeTable(options.settings ?? {});
    this.quick = !!q;
    if (this.settings.ranked && !ladderFor(this.settings, this.settings.players)) this.settings.ranked = false;
    this.botLevel = options.botLevel === 'mix' ? 'mix' : asLevel(options.botLevel) ?? 2;
    this.maxClients = this.settings.players;
    this.autoDispose = true;
    outbox.on('delivered', this.onDelivered);

    this.onMessage('start', client => this.hostOnly(client, () => this.start()));
    this.onMessage('addBot', (client, m: { level?: number }) => this.hostOnly(client, () => this.addBot(m?.level)));
    this.onMessage('removeSeat', (client, m: { seat: number }) => this.hostOnly(client, () => this.removeSeat(m?.seat)));
    this.onMessage('kick', (client, m: { playerId: string }) => this.hostOnly(client, () => this.kick(m?.playerId)));
    this.onMessage('rematch', client => this.hostOnly(client, () => this.rematch()));
    this.onMessage('act', (client, a: Action) => this.act(client, a));
    this.onMessage('chat', (client, m: { text: string }) => this.say(client, m?.text));
    this.onMessage('report', (client, m: { playerId: string; reason?: string }) => this.report(client, m));
    this.onMessage('ping', client => client.send('pong', Date.now()));

    void this.publishMeta();
  }

  async onAuth(_client: Client, _options: any, context: AuthContext): Promise<Player> {
    const player = await verifyPlayerToken(context.token);
    if (this.kicked.has(player.id)) throw new Error('The host removed you from this table');
    return player;
  }

  onJoin(client: Client, options: { spectate?: boolean }, player: Player) {
    const existing = this.seats.find(s => s.id === player.id && !s.bot);
    if (existing && (!existing.left || this.status !== 'over')) {
      // Same person coming back (new tab, or after a drop): take the seat back from autopilot.
      existing.sessionId = client.sessionId;
      existing.connected = true;
      if (existing.autopilot && this.game) { const i = this.seats.indexOf(existing); this.game.players[i].bot = false; withdraw(this.game, i); }
      existing.autopilot = false;
      existing.left = false;
      this.system(`${existing.name} is back at the table.`);
    } else if (options?.spectate) {
      if (this.spectators.size >= MAX_SPECTATORS) throw new Error('Too many people are watching');
      this.spectators.set(client.sessionId, player);
    } else if (this.status !== 'waiting') {
      throw new Error('This game has already started');
    } else {
      if (this.seats.filter(s => !s.bot).length >= this.settings.players) throw new Error('This table is full');
      if (this.seats.length >= this.settings.players) this.seats.splice(this.seats.findIndex(s => s.bot), 1);
      this.seats.push({ id: player.id, name: this.uniqueName(player.name), bot: false, level: 2, sessionId: client.sessionId, connected: true, autopilot: false, left: false });
      if (!this.hostId) this.hostId = player.id;
      this.system(`${player.name} sat down.`);
    }
    client.send('chatHistory', this.chat.slice(-100));
    this.changed();
  }

  async onLeave(client: Client, consented: boolean) {
    if (this.spectators.delete(client.sessionId)) return this.changed();
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat) return;
    seat.connected = false;
    if (this.status === 'waiting') {
      this.seats.splice(this.seats.indexOf(seat), 1);
      this.system(`${seat.name} left.`);
      if (seat.id === this.hostId) this.hostId = this.seats.find(s => !s.bot)?.id ?? '';
      return this.changed();
    }
    if (this.status === 'playing' && !consented) {
      this.system(`${seat.name} lost connection. Saving the seat for ${RECONNECT_SECONDS / 60} minutes.`);
      this.changed();
      try {
        const back = await this.allowReconnection(client, RECONNECT_SECONDS);
        seat.sessionId = back.sessionId;
        seat.connected = true;
        this.system(`${seat.name} reconnected.`);
        return this.changed();
      } catch { /* timed out */ }
    }
    if (this.status === 'playing') {
      seat.left = true;
      this.autopilot(seat, `${seat.name} left. A Clerk bot trades for them.`);
    }
    if (seat.id === this.hostId) this.hostId = this.seats.find(s => !s.bot && s.connected)?.id ?? this.hostId;
    this.changed();
  }

  onDispose() {
    outbox.off('delivered', this.onDelivered);
    seatRegistry.remove(this.roomId);
    this.stopTimers();
  }

  /* ---------------------------------------------------------------- host actions */

  private hostOnly(client: Client, fn: () => void) {
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat || seat.id !== this.hostId) return client.send('error', 'Only the host can do that');
    fn();
  }

  private uniqueName(name: string) {
    let n = name, k = 2;
    while (this.seats.some(s => s.name === n)) n = `${name} ${k++}`;
    return n;
  }

  private nextBotLevel(): BotLevel {
    if (this.botLevel !== 'mix') return this.botLevel;
    return ([4, 3, 2, 1] as BotLevel[])[this.seats.filter(s => s.bot).length % 4];
  }

  private addBot(level?: number) {
    if (this.status !== 'waiting' || this.seats.length >= this.settings.players) return;
    const lv = asLevel(level) ?? this.nextBotLevel();
    const used = new Set(this.seats.map(s => s.name));
    const base = BOT_NAMES.find(n => !used.has(n)) ?? 'Bot';
    this.seats.push({ id: `bot-${randomUUID().slice(0, 8)}`, name: this.uniqueName(base), bot: true, level: lv, sessionId: null, connected: true, autopilot: false, left: false });
    this.changed();
  }

  private removeSeat(i: number) {
    const s = this.seats[i];
    if (this.status !== 'waiting' || !s || !s.bot) return;
    this.seats.splice(i, 1);
    this.changed();
  }

  private kick(playerId: string) {
    const seat = this.seats.find(s => s.id === playerId && !s.bot);
    if (!seat || seat.id === this.hostId) return;
    this.kicked.add(playerId);
    const client = this.clients.find(c => c.sessionId === seat.sessionId);
    if (this.status === 'waiting') { this.seats.splice(this.seats.indexOf(seat), 1); this.system(`The host removed ${seat.name}.`); }
    else { seat.left = true; seat.sessionId = null; seat.connected = false; this.autopilot(seat, `The host removed ${seat.name}. A Clerk bot trades for them.`); }
    client?.leave(4001, 'The host removed you from this table');
    this.changed();
  }

  /** A bot takes over this person's seat and keeps trading. */
  private autopilot(seat: Seat, msg: string) {
    seat.autopilot = true;
    this.system(msg);
    const g = this.game, i = this.seats.indexOf(seat);
    if (!g || i < 0 || this.status !== 'playing') return;
    g.players[i].bot = true;
    g.players[i].level = 1;
    g.players[i].next = 0;
  }

  private start() {
    if (this.status !== 'waiting') return;
    while (this.seats.length < this.settings.players) this.addBot();
    const ladder = this.settings.ranked ? ladderFor(this.settings, this.seats.length) : null;
    this.matchId = randomUUID();
    this.finished = false;
    this.stopTimers();
    const { deck, bullBear, target } = this.settings;
    this.game = createGame({ rules: { deck, bullBear, target }, ladder, players: this.seats.map(s => ({ id: s.id, name: s.name, bot: s.bot, level: s.bot ? s.level : 2 })) });
    this.status = 'playing';
    seatRegistry.set(this.roomId, this.seats.filter(s => !s.bot).map(s => s.id));
    this.system(`The exchange opens. ${rulesSummary(this.settings, this.seats.length)[0]}`);
    this.later(600 / config.pace, () => this.dealNow());
    this.loop = setInterval(() => this.run(), TICK_MS);
    this.changed();
  }

  private dealNow() {
    const g = this.game;
    if (!g || g.over || this.status !== 'playing' || (g.phase !== 'corner' && g.round > 0)) return;
    this.nextDealAt = 0;
    deal(g, Date.now(), OPEN_DELAY / config.pace);
    this.changed();
  }

  /** The table clock: opens the market, moves the bots, deals the next hand. */
  private run() {
    const g = this.game;
    if (!g || this.status !== 'playing') return;
    const now = Date.now();
    try {
      let moved = tick(g, now);
      if (step(g, now, config.pace)) moved = true;
      if (g.phase === 'corner' && !this.nextDealAt) { this.nextDealAt = now + NEXT_HAND_MS / config.pace; moved = true; }
      if (g.phase === 'corner' && now >= this.nextDealAt) return this.dealNow();
      if (moved) this.changed();
    } catch (e) { console.error(`[table ${this.roomId}] tick failed`, e); }
  }

  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => { this.timers.delete(t); try { fn(); } catch (e) { console.error(`[table ${this.roomId}] step failed`, e); } }, Math.max(0, ms));
    this.timers.add(t);
  }
  private stopTimers() {
    this.timers.forEach(t => clearTimeout(t)); this.timers.clear();
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  private rematch() {
    if (this.status !== 'over') return;
    this.stopTimers();
    this.seats = this.seats.filter(s => s.bot || (s.connected && !s.left));
    this.seats.forEach(s => { s.autopilot = false; });
    this.game = null;
    this.nextDealAt = 0;
    this.status = 'waiting';
    this.system('The host set up a rematch.');
    this.changed();
  }

  /* ---------------------------------------------------------------- play */

  private seatOf(client: Client) { return this.seats.findIndex(s => s.sessionId === client.sessionId); }

  private act(client: Client, a: Action) {
    const g = this.game;
    if (!g || this.status !== 'playing') return client.send('error', 'The game has not started');
    const seat = this.seatOf(client);
    if (seat < 0) return client.send('error', 'You are not seated at this table');
    const now = Date.now();
    let err: string | null = null;
    switch (a?.t) {
      case 'offer': err = offer(g, seat, Array.isArray(a.ids) ? a.ids.slice(0, 4) : [], now); break;
      case 'withdraw': withdraw(g, seat); break;
      case 'take': {
        const other = Number(a.seat);
        if (!g.players[other]) { err = 'Pick another trader'; break; }
        // Not shouting yet: shout these cards and take the offer in one go.
        if (!g.players[seat].offer && Array.isArray(a.ids)) err = offer(g, seat, a.ids.slice(0, 4), now);
        if (!err) err = trade(g, seat, other);
        break;
      }
      case 'ring': err = ring(g, seat, now); break;
      case 'deal': {
        const dealerHuman = !this.seats[g.dealer]?.bot && !this.seats[g.dealer]?.autopilot;
        const ok = g.phase === 'corner' && (dealerHuman ? g.dealer === seat : this.seats[seat]?.id === this.hostId);
        if (!ok) err = g.phase === 'corner' ? (dealerHuman ? `${g.players[g.dealer].name} deals the next hand` : 'The host deals for a bot') : 'Not time to deal';
        else return this.dealNow();
        break;
      }
      default: err = 'Unknown action';
    }
    if (err) client.send('error', err);
    else this.changed();
  }

  /** Called after every step: push views, finish the game when it ends. */
  private changed() {
    const g = this.game;
    if (g && this.status === 'playing' && g.over && !this.finished) {
      this.finished = true;
      this.later(2500 / config.pace, () => this.finish());
    }
    this.pushViews();
    void this.publishMeta();
  }

  private finish() {
    if (this.status !== 'playing') return;
    this.status = 'over';
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
    const result = buildResult({ matchId: this.matchId, game: config.gameId, tableName: this.settings.name, state: this.game!, seats: this.seats });
    void outbox.enqueue(result).catch(err => console.error('[outbox] enqueue failed', err));
    this.broadcast('result', result);
    seatRegistry.remove(this.roomId);
    this.changed();
  }

  private tableInfo() {
    return {
      roomId: this.roomId, matchId: this.matchId, status: this.status, hostId: this.hostId, settings: this.settings,
      ladder: this.game ? this.game.ladder : this.settings.ranked ? ladderFor(this.settings, this.settings.players) : null, summary: rulesSummary(this.settings, this.settings.players),
      botLevel: this.botLevel,
      seats: this.seats.map(s => ({ id: s.id, name: s.name, bot: s.bot, level: s.bot ? BOT_LEVELS[s.level] : null, connected: s.connected, autopilot: s.autopilot, host: s.id === this.hostId })),
    };
  }

  private pushViews() {
    const info = { ...this.tableInfo(), nextIn: this.nextDealAt ? Math.max(0, this.nextDealAt - Date.now()) : 0 };
    const now = Date.now();
    for (const c of this.clients) {
      const seat = this.seatOf(c);
      c.send('table', { ...info, you: seat >= 0 ? seat : null, view: this.game ? viewFor(this.game, seat >= 0 ? seat : null, now) : null });
    }
  }

  private async publishMeta() {
    const meta: TableMeta = {
      name: this.settings.name, ladder: this.settings.ranked ? ladderFor(this.settings, this.settings.players) : null, ranked: this.settings.ranked, status: this.status,
      players: this.settings.players, seated: this.seats.map(s => ({ name: s.name, bot: s.bot })),
      host: this.seats.find(s => s.id === this.hostId)?.name ?? '', summary: rulesSummary(this.settings, this.settings.players), round: this.game?.round ?? 0,
      target: this.settings.target, deck: this.settings.deck, quick: this.quick,
    };
    const key = JSON.stringify(meta);
    if (key === this.lastMeta) return;
    this.lastMeta = key;
    await this.setMetadata(meta);
    updateLobby(this); // setMetadata alone does not refresh the lobby list
  }

  /* ---------------------------------------------------------------- chat and safety */

  private system(text: string) {
    const line: ChatLine = { at: Date.now(), id: '', name: '', text, sys: true };
    this.chat.push(line);
    if (this.chat.length > 300) this.chat.shift();
    this.broadcast('chat', line);
  }

  private say(client: Client, raw: unknown) {
    const text = String(raw ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300);
    if (!text) return;
    const now = Date.now();
    if (now - (this.lastChat.get(client.sessionId) ?? 0) < 700) return client.send('error', 'Slow down a little');
    this.lastChat.set(client.sessionId, now);
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat) return;
    const line: ChatLine = { at: now, id: seat.id, name: seat.name, text };
    this.chat.push(line);
    if (this.chat.length > 300) this.chat.shift();
    this.broadcast('chat', line);
  }

  private report(client: Client, m: { playerId: string; reason?: string }) {
    const from = this.seats.find(s => s.sessionId === client.sessionId);
    if (!from || !m?.playerId) return;
    const entry = { at: new Date().toISOString(), room: this.roomId, matchId: this.matchId, from: from.id, about: m.playerId, reason: String(m.reason ?? '').slice(0, 500), recentChat: this.chat.filter(c => c.id === m.playerId).slice(-20) };
    console.warn('[report]', JSON.stringify(entry));
    void reportToLauncher(entry);
    client.send('notice', 'Thanks. The report was sent to the family admins.');
  }
}

async function reportToLauncher(entry: object) {
  const { apiUrl, resultSecret } = config.launcher;
  const fs = await import('node:fs/promises');
  await fs.mkdir(config.dataDir, { recursive: true });
  await fs.appendFile(`${config.dataDir}/reports.jsonl`, JSON.stringify(entry) + '\n');
  if (!apiUrl || !resultSecret) return;
  const { signBody } = await import('../outbox.js');
  const body = JSON.stringify(entry);
  await fetch(`${apiUrl.replace(/\/$/, '')}/v1/reports`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-game-id': config.gameId, 'x-game-signature': signBody(body, resultSecret) }, body }).catch(() => {});
}
