import type { Room } from 'colyseus.js';
import {
  BOT_LEVELS, BYK, DECKS, TARGETS, WORDS, isWild, kindName, rulesSummary, validOffer,
  type BotLevel, type Fx, type GameView, type HandCardView, type Kind,
} from '@bushel/rules';
import { Template } from './dc.js';
import { GEOM, DESKTOP, PHONE, KEYF, IMG } from './tpl.js';
import { forget, net, remember, type ChatLine, type TableInfo } from './net.js';
import { $, ask, closeModal, esc, initials, toast } from './ui.js';
import { voice } from './voice.js';
import { bridge } from './launcher-bridge.js';
import { av } from './launcher-av.js';
import { cardBack, cardBackSvg, gameLook, shade, styleTag, tableTheme, wantLooks } from './cosmetics.js';
import { rankDelta, rankTag } from './rank-badge.js';

let room: Room | null = null;
let TI: TableInfo | null = null;
let chat: ChatLine[] = [];
let ratings: any = null;
let result: any = null;
let voiceTried = '';

type Lay = 'desktop' | 'phone';
let lay: Lay = 'desktop';
let tpl: Template | null = null;
let tplLay: Lay | null = null;

interface Fly { x0: number; y0: number; x1: number; y1: number; t0: number; end: number; img: string; rot: number }

/** Things only this screen cares about: selection, animations, clocks turned into local time. */
const ui = {
  sel: [] as number[], help: false, overHidden: '', roundHidden: 0,
  fxSeen: 0, fxRound: -1, flies: Array<Fly | null>(90).fill(null),
  openAt: 0, nextAt: 0, ringAt: 0, roundAt: 0, dealtAt: 0, freshAt: 0, freshTn: 0,
  saidAt: [] as number[], doneAt: [] as number[], note: null as null | { text: string; until: number },
};
let loopT = 0;

const you = () => (TI?.you ?? null) as number | null;
const motionOk = () => !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const cardImg = (k: Kind) => IMG[k] ?? IMG.back;

// ---- Locker looks: each trader's card backs (Bushel & Bell decks, else their card back), the host's bell and table theme.
const backCache = new Map<string, string>();
/** The back of the cards seat i holds: their Harvest Moon / Red Barn deck, else their Locker card back, else the normal back. */
function backOf(i: number): string {
  const id = TI?.seats[i]?.id;
  const g = gameLook(id);
  if (g && g.a.length >= 3) {
    const [bg, fg, icon] = g.a.map(String);
    const k = `${bg}|${fg}|${icon}`;
    if (!backCache.has(k)) backCache.set(k, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardBackSvg(icon, bg, fg))}`);
    return backCache.get(k)!;
  }
  return cardBack(id)?.url ?? IMG.back;
}
let looksFor = '';
function applyLooks(t: TableInfo) {
  const ids = t.seats.filter(s => !s.bot).map(s => s.id);
  const key = ids.join(',');
  if (key === looksFor) return;
  looksFor = key;
  wantLooks(ids);
  const host = t.seats.find(s => s.host && !s.bot)?.id;
  tableTheme(host, (th, felt) => `div[style*="#3b5a3a,#203219"] { background: radial-gradient(ellipse, ${shade(felt, 0.12)}, ${shade(felt, -0.35)} 72%) !important; }
div[style*="#7a4a26 0 60px"] { background: repeating-linear-gradient(90deg, ${th.rim} 0 60px, ${shade(th.rim, -0.2)} 60px 62px), ${th.rim} !important; }`);
}
/** The bell on the table is the host's: a non-brass bell (Silver) is drawn in its own metal. */
function applyBell() {
  const host = TI?.seats.find(s => s.host && !s.bot)?.id;
  const g = gameLook(host);
  const bell = g && g.key !== 'brass' && g.a.length === 2 ? g : null;
  styleTag('bbBell', bell ? `div[style*="transform-origin:50% 10%"] svg { filter: grayscale(1) brightness(1.15) contrast(1.05); }` : null);
}

export const currentRoom = () => room;
export const inTable = () => !!room;

/* ------------------------------------------------------------------ joining */

export async function enter(r: Room) {
  if (room && room !== r) await leave(false);
  room = r; TI = null; chat = []; ratings = null; result = null; voiceTried = ''; ui.overHidden = ''; ui.sel = []; ui.fxSeen = 0; ui.fxRound = -1;
  remember(r);
  r.onMessage('table', (t: TableInfo) => { receive(t); render(); });
  r.onMessage('chat', (l: ChatLine) => { chat.push(l); chat = chat.slice(-200); renderChat(); });
  r.onMessage('chatHistory', (ls: ChatLine[]) => { chat = ls; renderChat(); });
  r.onMessage('error', (m: string) => { if (!/market is closed|offer is gone|Not time/.test(m)) note(m); });
  r.onMessage('notice', (m: string) => toast(m));
  r.onMessage('result', (res: any) => { result = res; render(); });
  r.onMessage('ratings', (rr: any) => { ratings = rr; render(); });
  r.onMessage('pong', () => {});
  r.onLeave(code => {
    if (room !== r) return;
    room = null; TI = null; forget(); bridge.setTable(null); void voice.leave();
    if (code === 4001) toast('The host removed you from the table.');
    else if (code > 1000) toast('Disconnected from the table.');
    renderEmpty();
  });
  location.hash = 'play';
}

export async function leave(goLobby = true) {
  const r = room;
  room = null; TI = null; forget(); bridge.setTable(null);
  await voice.leave();
  closeModal();
  if (r) await r.leave(true).catch(() => {});
  renderEmpty();
  if (goLobby) location.hash = 'lobby';
}

export async function tryResume() {
  const r = await net.resume();
  if (r) await enter(r);
  return !!r;
}

function renderEmpty() {
  $('#empty').hidden = false; $('#waiting').hidden = true; $('#table').hidden = true;
  $('#game').classList.add('idle'); document.body.classList.remove('talk', 'ingame');
  clearInterval(loopT); loopT = 0;
}

/* ------------------------------------------------------------------ server updates -> local clocks and animations */

function receive(t: TableInfo) {
  const now = Date.now();
  TI = t;
  applyLooks(t); applyBell();
  const v = t.view;
  if (!v) return;
  ui.openAt = v.phase === 'deal' ? now + v.opensIn : ui.openAt;
  ui.nextAt = t.nextIn ? now + t.nextIn : 0;
  const n = v.players.length;
  // Keep only selected cards that are still in the hand (a swap may have taken them).
  const have = new Set((v.hand ?? []).map(c => c.id));
  ui.sel = ui.sel.filter(id => have.has(id));
  // First view after joining: don't replay old animations.
  if (ui.fxRound < 0) { ui.fxSeen = v.fxN; ui.fxRound = v.round; if (v.phase === 'corner' || v.phase === 'over') ui.ringAt = now - 5000; return; }
  for (const f of v.fx) {
    if (f.id <= ui.fxSeen) continue;
    ui.fxSeen = f.id;
    animate(f, v, n, now);
  }
}

function animate(f: Fx, v: GameView, n: number, now: number) {
  const me = you() ?? 0;
  const rel = (seat: number) => (seat - me + n) % n;
  if (f.type === 'deal') {
    ui.dealtAt = now; ui.sel = []; ui.roundHidden = 0; ui.ringAt = 0;
    const c = { x: L().bellX, y: L().bellY };
    f.order.forEach((who, k) => { if (k < 80) fly(c, seatXY(rel(who), n), k * 22, backOf(who)); });
  } else if (f.type === 'shout') {
    ui.saidAt[f.who] = now;
  } else if (f.type === 'trade') {
    const A = seatXY(rel(f.a), n), B = seatXY(rel(f.b), n);
    for (let k = 0; k < f.n; k++) { fly(A, B, k * 70, backOf(f.a)); fly(B, A, k * 70 + 35, backOf(f.b)); }
    ui.saidAt[f.a] = ui.saidAt[f.b] = ui.doneAt[f.a] = ui.doneAt[f.b] = now;
    if (f.a === me || f.b === me) {
      const other = v.players[f.a === me ? f.b : f.a];
      const got = (v.hand ?? []).filter(c => c.fresh === f.tn);
      const names: Record<string, number> = {};
      for (const c of got) names[kindName(c.c)] = (names[kindName(c.c)] ?? 0) + 1;
      const txt = Object.entries(names).map(([k, c]) => `${c} ${k}`).join(' + ');
      if (txt) note(`Swapped with ${other.name}: you got ${txt}`);
      ui.freshAt = now; ui.freshTn = f.tn; ui.sel = [];
    }
  } else if (f.type === 'ring') {
    ui.ringAt = now; ui.roundAt = now + 1900;
  }
}

function note(text: string) { ui.note = { text, until: Date.now() + 2800 }; }

function fly(from: { x: number; y: number }, to: { x: number; y: number }, delay: number, img = IMG.back) {
  if (!motionOk()) return;
  const now = Date.now();
  for (let k = 0; k < ui.flies.length; k++) {
    const f = ui.flies[k];
    if (!f || now > f.end) { ui.flies[k] = { x0: from.x, y0: from.y, x1: to.x, y1: to.y, t0: now + delay, end: now + delay + 900, img, rot: Math.random() * 40 - 20 }; return; }
  }
}

/* ------------------------------------------------------------------ voice and cameras */

let voiceErr = '';
let voiceBusy = false;

async function joinVoice(manual: boolean) {
  if (!TI || TI.you === null || voiceBusy) return;
  const key = `table:${TI.roomId}`;
  voiceBusy = true; render();
  try { await voice.join(key, { mic: true, cam: av.get().joinCamera !== false }); voiceErr = ''; }
  catch (e: any) {
    voiceErr = e?.message ?? 'Voice is unavailable';
    if (manual || !voiceErr.includes('Permission')) toast(`Voice and cameras couldn't connect: ${voiceErr}. Tap Mic or Camera to try again.`);
  }
  voiceBusy = false; render();
}

async function syncVoice() {
  if (!TI || TI.you === null) { if (voice.key.startsWith('table:')) await voice.leave(); return; }
  const key = `table:${TI.roomId}`;
  if (TI.status === 'playing' && voice.key !== key && voiceTried !== key) {
    voiceTried = key; // one automatic try per table; the Mic and Camera buttons try again
    await joinVoice(false);
  }
}
const voiceLive = () => !!TI && !!voice.room && voice.key === `table:${TI.roomId}`;

/** Move each player's camera <video> into the oval frame at their seat. */
function placeVideos() {
  if (!TI) return;
  TI.seats.forEach((s, i) => {
    const box = document.querySelector<HTMLElement>(`#tpl [data-cam="${i}"]`);
    const el = i === you() ? voice.localVideo : voice.videos.get(s.id) ?? null;
    if (!box) { if (el && el.closest('#tpl')) el.remove(); return; }
    const cur = box.querySelector('video');
    if (cur && cur !== el) cur.remove();
    el?.classList.toggle('me', i === you());
    if (el && el.parentElement !== box) { box.appendChild(el); void el.play().catch(() => {}); }
  });
}

async function avClick(cam: boolean) {
  if (!voiceLive()) { await joinVoice(true); return; }
  if (cam) { const want = !voice.camOn; await voice.setCamera(want); if (want && !voice.camOn) toast('Camera is off. If it should be on, allow camera access for this site in your browser.'); }
  else await voice.setMic(!voice.micOn);
  render();
}

/* ------------------------------------------------------------------ layout */

const L = () => GEOM[lay] as any;

function pickLayout(): Lay {
  return innerWidth < 1000 && innerHeight < 600 ? 'phone' : 'desktop';
}

/** Scale the fixed-size table to fit the screen. */
function fit() {
  const g = L(), el = $('#table');
  const sc = Math.min(innerWidth / g.W, innerHeight / g.H);
  el.style.width = `${g.W}px`; el.style.height = `${g.H}px`;
  el.style.transform = `translate(-50%, -50%) scale(${sc})`;
  document.body.classList.toggle('lay-phonegame', lay === 'phone');
}

function ensureTpl() {
  const want = pickLayout();
  if (tpl && tplLay === want) return;
  lay = want; tplLay = want;
  const host = $('#tpl');
  host.innerHTML = '';
  tpl = new Template(want === 'phone' ? PHONE : DESKTOP, host);
  fit();
}

/** Where seat k sits on screen, counting from you (k = 0, at your hand) clockwise around the table. */
function seatXY(k: number, n: number) {
  const g = L();
  if (k === 0) return { x: g.meX, y: g.meY, a: 90 };
  const others = n - 1;
  // On the computer layout the two side seats sit a little below the middle, clear of the chalkboard and ticker.
  const a0 = g.phone ? g.a0 : g.a0 - 4, a1 = g.phone ? g.a1 : g.a1 + 4;
  if (others === 1) return pt(g, 270);
  if (n < 7 || k === 1 || k === others) return pt(g, a0 + (a1 - a0) * (k - 1) / (others - 1));
  // Seven or eight traders: the two side seats stay put and the rest spread evenly across the top of the table,
  // between the chalkboard and the ticker, so no two frames overlap.
  const span = g.phone ? 0.66 : 0.61;
  const x = g.cx - g.rx * span + (2 * g.rx * span) * (k - 2) / (others - 3);
  const dx = (x - g.cx) / g.rx, y = g.cy - g.ry * Math.sqrt(Math.max(0, 1 - dx * dx));
  return { x, y, a: (Math.atan2((y - g.cy) / g.ry, dx) * 180 / Math.PI + 360) % 360 };
}
function pt(g: any, a: number) {
  const r = a * Math.PI / 180;
  return { x: g.cx + g.rx * Math.cos(r), y: g.cy + g.ry * Math.sin(r), a };
}

/* ------------------------------------------------------------------ render */

function render() {
  if (!TI) return;
  $('#empty').hidden = true;
  renderWaiting();
  void syncVoice();
  const v = TI.view;
  $('#table').hidden = !v;
  $('#game').classList.toggle('idle', !v); document.body.classList.toggle('ingame', !!v);
  if (!v) return;
  ensureTpl();
  tpl!.render(vals(v));
  placeVideos();
  reportTable();
  if (!loopT) loopT = window.setInterval(() => { if (TI?.view && !document.hidden) render(); }, 110);
}

function vals(v: GameView): Record<string, any> {
  const g = L(), now = Date.now(), me = you() ?? 0, mp = v.players[me], n = v.players.length;
  const V: Record<string, any> = {};
  const counting = v.phase === 'deal' && v.round > 0 && now < ui.openAt;
  const open = v.phase === 'open';
  const ringing = !!ui.ringAt && now - ui.ringAt < 1900;
  const hand: HandCardView[] = v.hand ?? [];
  const byId = (id: number) => hand.find(c => c.id === id);

  // ---- top bar
  V.handLabel = `Hand ${Math.max(1, v.round)}`;
  V.deckLabel = `${DECKS[v.rules.deck].label} deck${v.rules.bullBear ? ' + Bull & Bear' : ''} · first to ${v.rules.target}`;
  V.status = v.over ? (v.final ? `${v.players[v.champ].name} wins the exchange` : 'Game over')
    : v.round === 0 ? 'Shuffling…'
      : counting ? `Sort your hand… market opens in ${Math.max(1, Math.ceil((ui.openAt - now) / 1000))}`
        : open ? 'The market is open! Shout and swap'
          : v.last ? `${v.players[v.last.who].name}: ${v.last.title}` : 'Dealing…';
  V.statusStyle = `display:flex;align-items:center;gap:8px;padding:6px 16px;border-radius:999px;white-space:nowrap;font:800 ${g.statusFs}px Bitter,serif;border:2px solid ${open ? '#7fc06a' : '#e2b04a'};background:${open ? '#24361f' : '#2b1a0f'};color:#fff1cf`;
  V.statusDot = `width:10px;height:10px;border-radius:50%;background:${open ? '#7fd35a' : '#f0cc6a'};${open ? 'animation:bbPulse 1s ease-in-out infinite' : ''}`;
  const live = voiceLive(), micOn = live && voice.micOn, camOn = live && voice.camOn;
  const avBtn = (on: boolean) => `display:flex;align-items:center;gap:6px;height:${g.btnH}px;padding:0 ${g.phone ? 9 : 12}px;border-radius:10px;cursor:pointer;font:800 13px Bitter,serif;${on ? 'background:#2f6b25;border:2px solid #7fc06a;color:#eaffdf' : `background:#7c1f16;border:2px ${live ? 'solid' : 'dashed'} #e46a5a;color:#ffe2dc`}`;
  V.micStyle = avBtn(micOn); V.camStyle = avBtn(camOn);
  V.micOn = micOn; V.micOff = !micOn; V.camOn = camOn; V.camOff = !camOn;
  V.micLabel = voiceBusy ? 'Connecting…' : micOn ? 'Mic on' : 'Mic off';
  V.camLabel = voiceBusy ? 'Connecting…' : camOn ? 'Camera on' : 'Camera off';
  V.toggleMic = () => void avClick(false);
  V.toggleCam = () => void avClick(true);
  V.openAV = () => av.open();
  V.toggleHelp = () => { ui.help = !ui.help; render(); }; V.helpShow = ui.help;

  // ---- chalkboard and ticker (desktop)
  V.board = v.crops.map(k => ({ n: BYK[k].n, v: BYK[k].v }));
  V.standings = v.players.map((p, i) => ({ n: p.name + (i === me ? ' (you)' : ''), v: p.score, dot: `width:10px;height:10px;border-radius:50%;flex:none;background:${p.color}`, bar: `height:4px;border-radius:2px;background:${p.color};width:${Math.max(2, Math.min(100, p.score / v.rules.target * 100))}%` }));
  V.log = v.log.slice(-g.logN).reverse().map(l => ({ t: l.text, dot: `width:8px;height:8px;border-radius:50%;flex:none;margin-top:4px;background:${l.seat >= 0 ? v.players[l.seat]?.color ?? '#8a6a44' : '#8a6a44'}` }));

  // ---- the other traders, clockwise from your left
  const myOffer = v.myOffer ?? [];
  const myN = myOffer.length;
  const sel = ui.sel.filter(id => byId(id));
  const selCards = sel.map(id => byId(id)!).map(c => ({ id: c.id, c: c.c }));
  const selOk = sel.length > 0 && validOffer(selCards);
  const small = n >= 7 ? 0.78 : 1;
  V.seats = [];
  for (let k = 1; k < n; k++) {
    const i = (me + k) % n, p = v.players[i], xy = seatXY(k, n);
    const shouting = !!ui.saidAt[i] && now - ui.saidAt[i] < 1300;
    const x = Math.round(xy.x - g.camW / 2), y = Math.round(xy.y - g.camH / 2);
    const off = open ? p.offer : 0, done = !!ui.doneAt[i] && now - ui.doneAt[i] < 1000 && !off;
    const canTake = open && off > 0 && ((myN > 0 && myN >= off) || (!myN && selOk && sel.length >= off));
    const seat: Record<string, any> = {
      box: `position:absolute;left:${x}px;top:${y}px;width:${g.camW}px;z-index:30;animation:bbRise .5s ease-out both${small < 1 ? `;scale:${small}` : ''}`,
      frame: `padding:${g.phone ? 3 : 6}px;border-radius:14px;background:linear-gradient(#6b4325,#3b2213);border:3px solid ${v.last?.who === i && !open ? '#f0cc6a' : '#1c0f07'};box-shadow:0 10px 24px rgba(0,0,0,.55)${shouting ? `,0 0 0 3px ${p.color}` : ''}`,
      name: p.name, score: `${p.score} pts`, count: `${p.cards} cards`,
      dot: `width:9px;height:9px;border-radius:50%;flex:none;background:${p.color}`,
      hasOffer: off > 0, offerWord: off ? WORDS[off] : '',
      backs: [0, 1, 2, 3].slice(0, off).map(b => ({ st: `width:${g.miniW}px;height:${Math.round(g.miniW * 1.5)}px;margin-left:${b ? -g.miniW * 0.55 : 0}px;transform:rotate(${(b - (off - 1) / 2) * 9}deg);border-radius:4px;box-shadow:0 2px 4px rgba(0,0,0,.5)`, img: backOf(i) })),
      bubble: `position:absolute;${g.phone ? `left:0;top:${Math.round(g.camH * 0.42)}px;` : xy.a < 200 ? `left:${g.camW + 8}px;top:${g.camH - 10}px;` : xy.a > 340 ? `left:${-g.camW - 8}px;top:${g.camH - 10}px;` : `left:0;top:${g.camH + g.bubB}px;`}width:${g.camW}px;box-sizing:border-box;padding:${g.phone ? '4px 6px' : '8px 10px'};border-radius:12px;background:#fbf3dd;border:3px solid #2b1a0f;box-shadow:0 8px 16px rgba(0,0,0,.45);animation:bbPop .25s ease-out both;z-index:35`,
      canTake, cantTake: off > 0 && !canTake,
      takeLabel: `Swap ${off || ''}`,
      takeHint: off ? (myN && myN < off ? 'Your offer is smaller' : `Pick ${off} ${off > 1 ? 'cards' : 'card'}`) : '',
      take: () => {
        if (myN) act({ t: 'take', seat: i });
        else if (selOk && sel.length >= off) act({ t: 'take', seat: i, ids: wildFirst(sel).slice(0, off) });
      },
      done,
      ...camFor(v, i, me),
    };
    V.seats.push(seat);
  }
  // card piles in front of each trader on the table
  V.piles = [];
  for (let k = 1; k < n; k++) {
    const a = seatXY(k, n).a * Math.PI / 180, px = g.plW / 2 + Math.cos(a) * g.plW * 0.34, py = g.plH / 2 + Math.sin(a) * g.plH * 0.32;
    V.piles.push({ st: `position:absolute;left:${Math.round(px - 30)}px;top:${Math.round(py - 45)}px;width:60px;height:90px;transform:rotate(${Math.round(seatXY(k, n).a + 90)}deg)`, img: backOf((me + k) % n) });
  }

  // ---- your hand
  const hn = hand.length, mid = (hn - 1) / 2, sp = Math.min(g.spread, g.handMax / Math.max(1, hn));
  V.hand = hand.map((c, k) => {
    const picked = sel.includes(c.id) || myOffer.includes(c.id), d = k - mid;
    const fresh = c.fresh === ui.freshTn && now - ui.freshAt < 1400;
    const dealt = now - ui.dealtAt < 2600;
    return {
      st: `position:absolute;left:${Math.round(g.meX + d * sp - g.cardW / 2)}px;bottom:${Math.round(g.handB - Math.abs(d) * Math.abs(d) * g.arc)}px;width:${g.cardW}px;height:${Math.round(g.cardW * 1.5)}px;padding:0;border:0;background:none;cursor:pointer;transform-origin:50% 120%;transition:transform .18s ease-out;transform:rotate(${(d * g.tilt).toFixed(1)}deg) translateY(${picked ? -g.lift : 0}px);z-index:${40 + k}`
        + (fresh && motionOk() ? ';animation:bbFlip .6s ease-out both' : dealt && motionOk() ? `;animation:bbDeal .45s ease-out ${(0.9 + k * 0.08).toFixed(2)}s both` : ''),
      img: cardImg(c.c), alt: kindName(c.c),
      glow: `position:absolute;inset:-4px;border-radius:14px;pointer-events:none;${myOffer.includes(c.id) ? 'box-shadow:0 0 0 4px #f0cc6a,0 0 24px #f0cc6a;animation:bbPulse 1s ease-in-out infinite' : picked ? 'box-shadow:0 0 0 4px #fff1cf,0 0 18px rgba(255,241,207,.7)' : 'box-shadow:0 8px 14px rgba(0,0,0,.45)'}`,
      tap: () => tapCard(c.id),
    };
  });
  const cnt: Record<string, number> = {};
  for (const c of hand) cnt[c.c] = (cnt[c.c] ?? 0) + 1;
  V.tally = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).map(k => {
    const wild = isWild(k as Kind), col = wild ? (k === 'bull' ? '#b5321f' : '#3e4a52') : BYK[k as keyof typeof BYK].c;
    return { pick: () => pickKind(k as Kind), t: `${kindName(k as Kind)} ×${cnt[k]}`, st: `display:flex;align-items:center;gap:5px;padding:3px 8px;cursor:pointer;border-radius:999px;background:#fbf3dd;border:2px solid #2b1a0f;font:800 ${g.chipFs}px Bitter,serif;color:#2b1a0f;white-space:nowrap`, sw: `width:10px;height:10px;border-radius:3px;border:1.5px solid #2b1a0f;background:${col}` };
  });

  // ---- your actions
  const cn = v.myCorner;
  V.canShout = open && !myN && selOk; V.cantShout = !V.canShout && !myN;
  V.shoutLabel = selOk ? `Shout “${['', 'One!', 'Two!', 'Three!', 'Four!'][sel.length]}”` : 'Shout';
  V.shoutHint = v.over ? 'Game over' : !open ? (counting ? 'Wait for the bell…' : 'Hand is over') : sel.length ? (selOk ? '' : 'One commodity per offer (Bull/Bear can ride along)') : 'Tap cards (or a chip) to offer 1 to 4 of one kind';
  V.shout = () => { if (open && !myN && selOk) act({ t: 'offer', ids: wildFirst(sel) }); };
  V.hasOffer = myN > 0 && open; V.myWord = myN ? WORDS[myN] : '';
  V.takeBack = () => { act({ t: 'withdraw' }); ui.sel = []; };
  V.canRing = open && !!cn; V.cantRing = !V.canRing;
  V.ringHint = v.bearBlocks ? 'The Bear blocks your corner. Trade it away!' : cn ? (cn.kind === 'double' ? 'Double Bull Corner!' : cn.kind === 'bull' ? 'Bull Corner!' : `Corner on ${BYK[cn.k].n}!`) : v.rules.bullBear ? 'Need 9 of a kind (or 8 + Bull)' : 'Need all 9 of a kind';
  V.ring = () => { if (open && v.myCorner) act({ t: 'ring' }); };
  V.bellBtn = `width:${g.bellBtn}px;height:${g.bellBtn}px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;border:4px solid #2b1a0f;${V.canRing ? 'background:radial-gradient(circle at 40% 30%,#fff1c2,#e2b04a 45%,#8a5a12);box-shadow:0 0 0 6px rgba(240,204,106,.4),0 0 30px #f0cc6a;animation:bbPulse .8s ease-in-out infinite' : 'background:radial-gradient(circle at 40% 30%,#8a7a5a,#4a3a24);opacity:.7;cursor:not-allowed'}`;
  V.myScore = `${mp.score} pts`; V.myCount = `${hn} cards`;
  V.me = { ...camFor(v, me, me), name: you() === null ? `${mp.name}` : `${mp.name} (you)`, dot: `width:9px;height:9px;border-radius:50%;flex:none;background:${mp.color}`, frame: `padding:${g.phone ? 3 : 6}px;border-radius:14px;background:linear-gradient(#6b4325,#3b2213);border:3px solid #1c0f07;box-shadow:0 10px 24px rgba(0,0,0,.55)${ui.saidAt[me] && now - ui.saidAt[me] < 1300 ? `,0 0 0 3px ${mp.color}` : ''}` };

  // ---- the bell, the stamp, the countdown
  const justOpened = open && now - ui.openAt < 900;
  V.bellStyle = `position:absolute;left:${g.bellX - g.bellW / 2}px;top:${g.bellY - g.bellW * 0.75}px;width:${g.bellW}px;height:${g.bellW}px;z-index:20;transform-origin:50% 10%;filter:drop-shadow(0 18px 14px rgba(0,0,0,.6));`
    + (motionOk() && (ringing || (counting && ui.openAt - now < 500) || justOpened) ? 'animation:bbRing .14s ease-in-out infinite alternate' : 'animation:bbBob 4s ease-in-out infinite');
  V.waves = motionOk() && (ringing || justOpened);
  V.stampShow = ringing && !!v.last;
  V.stampText = v.last?.title ?? ''; V.stampWho = v.last ? `${v.players[v.last.who].name} rings the bell` : '';
  V.countShow = counting; V.countN = Math.max(1, Math.ceil((ui.openAt - now) / 1000));
  V.openShow = open && now - ui.openAt < 1300;

  // ---- cards in the air
  V.flies = ui.flies.map(f => {
    if (!f || now > f.end || now < f.t0 - 40) return { st: 'display:none', img: IMG.back };
    const go = now >= f.t0;
    return { st: `position:absolute;left:0;top:0;width:${g.flyW}px;height:${Math.round(g.flyW * 1.5)}px;z-index:60;pointer-events:none;border-radius:6px;box-shadow:0 6px 12px rgba(0,0,0,.5);transition:transform .62s cubic-bezier(.3,.1,.3,1);transform:translate(${Math.round((go ? f.x1 : f.x0) - g.flyW / 2)}px,${Math.round((go ? f.y1 : f.y0) - g.flyW * 0.75)}px) rotate(${go ? f.rot + 360 : 0}deg)`, img: f.img };
  });

  V.toastShow = !!ui.note && now < ui.note.until; V.toastText = ui.note?.text ?? '';

  // ---- the corner card after the bell
  const last = v.last;
  const roundTime = !!last && now >= ui.roundAt && v.phase === 'corner';
  V.roundShow = roundTime && ui.roundHidden !== v.round;
  V.hideRound = () => { ui.roundHidden = v.round; render(); };
  if (last) {
    const w = v.players[last.who];
    V.rTitle = last.title; V.rWho = `${w.name}${last.who === me ? ' (you)' : ''} cornered the market`;
    V.rWhoStyle = `color:${w.color}`;
    const shown = last.cards;
    V.rCards = shown.map((c, k) => ({ img: cardImg(c), st: `width:${g.rCardW}px;margin-left:${k ? -Math.round(g.rCardW * 0.62) : 0}px;transform:rotate(${(k - (shown.length - 1) / 2) * 4}deg) translateY(${Math.round(Math.abs(k - (shown.length - 1) / 2) * 3)}px);border-radius:8px;transform-origin:50% 100%;box-shadow:0 6px 12px rgba(0,0,0,.4);animation:bbDeal .4s ease-out ${(k * 0.06).toFixed(2)}s both` }));
    V.rRows = last.deltas.map(d => {
      const p = v.players[d.who];
      return {
        n: p.name + (d.who === me ? ' (you)' : ''), why: d.lines.length ? d.lines.join(' · ') : 'No penalty', d: (d.total > 0 ? '+' : '') + d.total, tot: p.score,
        dot: `width:12px;height:12px;border-radius:50%;flex:none;background:${p.color}`,
        dst: `font:400 20px Rye,serif;width:56px;text-align:right;color:${d.total > 0 ? '#2f6b25' : d.total < 0 ? '#9e2b1f' : '#7a4a28'}`,
        bar: `height:6px;border-radius:3px;background:${p.color};width:${Math.max(1, Math.min(100, p.score / v.rules.target * 100))}%`,
      };
    });
    const dealerSeat = TI!.seats[v.dealer], dealerHuman = !!dealerSeat && !dealerSeat.bot && !dealerSeat.autopilot;
    const isHost = !!TI!.seats[me]?.host;
    const secs = ui.nextAt ? Math.max(0, Math.ceil((ui.nextAt - now) / 1000)) : 0;
    V.canDeal = dealerHuman ? v.dealer === me : isHost;
    V.cantDeal = !V.canDeal;
    V.dealLabel = v.dealer === me ? 'Deal the next hand' : `Deal for ${v.players[v.dealer].name}`;
    V.dealWait = `${v.players[v.dealer].name} deals the next hand${secs ? ` in ${secs}s` : '…'}`;
    V.rNext = `${v.players[v.dealer].name} deals the next hand${secs ? ` · dealing in ${secs}s` : ''}`;
  }
  V.nextHand = () => act({ t: 'deal' });

  // ---- game over
  const mid2 = TI!.matchId;
  V.overShow = v.over && !!v.final && ui.overHidden !== mid2 && (!ui.ringAt || now >= ui.roundAt);
  if (v.over && v.final) {
    const champ = v.players[v.champ];
    V.oWho = v.champ === me ? 'You win the exchange!' : `${champ.name} wins the exchange!`;
    V.oWhoStyle = `color:${champ.color}`;
    V.oReason = v.endReason;
    const pidOf = (seat: number) => { const x = TI!.seats[seat]; return x && !x.bot ? x.id : ''; };
    const delta = (seat: number) => { const pid = result?.seats?.find((s: any) => s.seat === seat)?.playerId; const r = ratings?.ratings?.find((x: any) => x.playerId === pid); return rankDelta(r); };
    V.oRows = v.final.map(f => {
      const p = v.players[f.seat], d = delta(f.seat);
      return { place: f.place, pid: pidOf(f.seat), n: f.seat === me ? 'You' : p.name, v: `${f.score} pts`, dot: `width:12px;height:12px;border-radius:50%;background:${p.color}`, delta: d === null ? '' : `${d >= 0 ? '+' : ''}${d}`, dstyle: `width:36px;text-align:right;font:800 12px Bitter,serif;color:${d === null ? '#7a4a28' : d >= 0 ? '#2f6b25' : '#9e2b1f'}` };
    });
    const humans = TI!.seats.filter(s => !s.bot).length;
    V.overNote = !result ? '' : result.ranked ? (!ratings ? 'Sending the result to your launcher…' : ratings.ratings?.length ? 'Ranks updated by your launcher.' : humans < 2 ? 'Saved as a win or loss. Ranks only move when two or more people play.' : 'Saved by your launcher.') : 'Casual game: wins and losses count, ranks do not change.';
  }
  V.isHost = !!TI!.seats[me]?.host;
  V.again = () => room?.send('rematch');
  V.toLobby = () => void leave();
  V.closeOver = () => { ui.overHidden = mid2; render(); };
  return V;
}

/** The Bull and Bear go first, so a lowered offer sneaks them in. */
const wildFirst = (ids: number[]) => {
  const h = TI?.view?.hand ?? [];
  const w = (id: number) => (isWild(h.find(c => c.id === id)?.c ?? 'wheat') ? 0 : 1);
  return ids.slice().sort((a, b) => w(a) - w(b));
};

function tapCard(id: number) {
  const v = TI?.view;
  if (!v || v.phase !== 'open') return;
  if (v.myOffer?.length) act({ t: 'withdraw' });
  const h = v.hand ?? [], card = h.find(c => c.id === id);
  if (!card) return;
  let sel = ui.sel.filter(x => h.some(c => c.id === x));
  const selCards = sel.map(x => h.find(c => c.id === x)!);
  const kind = selCards.find(c => !isWild(c.c))?.c ?? null;
  if (sel.includes(id)) sel = sel.filter(x => x !== id);
  else if (!isWild(card.c) && kind && kind !== card.c) sel = [id, ...selCards.filter(c => isWild(c.c)).map(c => c.id)].slice(0, 4);
  else if (sel.length < 4) sel.push(id);
  ui.sel = sel;
  render();
}

function pickKind(k: Kind) {
  const v = TI?.view;
  if (!v || v.phase !== 'open') return;
  if (v.myOffer?.length) act({ t: 'withdraw' });
  ui.sel = (v.hand ?? []).filter(c => c.c === k).slice(0, 4).map(c => c.id);
  render();
}

function camFor(v: GameView, i: number, me: number) {
  const p = v.players[i], s = TI!.seats[i], mine = i === me;
  const live = voiceLive();
  const talking = !!s && !s.bot && live ? voice.isTalking(s.id, mine) : false;
  const tag = s?.bot ? `${s.level ?? 'Bot'} bot` : s?.autopilot ? 'autopilot' : s && !s.connected ? 'away' : '';
  return {
    seat: String(i), pid: s && !s.bot ? s.id : '', init: initials(p.name),
    camOff: mine && !(live && voice.camOn),
    muted: mine ? !(live && voice.micOn) : false,
    talk: talking && !(mine && !voice.micOn),
    tag, tagShow: !!tag,
  };
}

const act = (a: object) => room?.send('act', a);

/* ------------------------------------------------------------------ chat, waiting room */

function renderChat() {
  const f = $('#gchat');
  f.innerHTML = chat.map(m => m.sys ? `<div class="sys">${esc(m.text)}</div>` : voice.blocked.has(m.id) ? '<div class="sys">Message from a blocked player hidden.</div>' : `<div><b>${esc(m.name)}</b> ${esc(m.text)}</div>`).join('');
  f.scrollTop = f.scrollHeight;
}

function reportTable() {
  const t = TI;
  if (!t || t.you === null) { bridge.setTable(null); return; }
  const people = t.seats.filter(s => !s.bot).length;
  bridge.setTable({ id: t.roomId, name: t.settings.name, status: t.status === 'waiting' ? 'waiting' : t.status === 'over' ? 'over' : 'playing', host: !!t.seats[t.you]?.host, openSeats: t.status === 'waiting' ? Math.max(0, t.settings.players - people) : 0 });
}

function put(sel: string, html: string) { const el = $(sel); if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; } }

function renderWaiting() {
  const t = TI!;
  reportTable();
  const w = $('#waiting');
  w.hidden = t.status !== 'waiting';
  if (w.hidden) return;
  const invited = bridge.invited(t.roomId, t.seats.map(s => s.id)).filter(i => i.status !== 'declined').length;
  const host = t.seats[t.you ?? -1]?.host;
  $('#wTitle').textContent = `${t.settings.name}: waiting for traders`;
  put('#wSeats', t.seats.map((s, i) => `<div class="seatrow"><span class="lb-who"><span class="dot ${s.connected ? '' : 'off'}"></span>${s.bot ? '' : bridge.avatarImg(s.id, s.name) + rankTag(s.id)}${esc(s.name)}${s.bot ? ` <span class="note">${s.level} bot</span>` : ''}${s.host ? ' <span class="tag">host</span>' : ''}</span>${host && s.bot ? `<button class="pm" data-rm="${i}">Remove</button>` : ''}</div>`).join('') +
    bridge.invitedHtml(t.roomId, t.seats.map(s => s.id)) +
    Array.from({ length: Math.max(0, t.settings.players - t.seats.length - invited) }, () => '<div class="seatrow note">Open seat: a bot takes it if you start now</div>').join(''));
  $('#wRules').innerHTML = t.summary.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('');
  $('#wHost').hidden = !host;
  put('#wInvite', bridge.inviteButtonHtml('Invite family'));
  $('#wNote').textContent = host ? 'Family members can join from the lobby. Start now to fill empty seats with bots.' : 'Waiting for the host to start.';
  $('#wRank').textContent = t.ladder ? 'Ranked on the Exchange ladder. Ranks move only when two or more people play.' : `${TARGETS[t.settings.target].label}: casual, ranks do not change.`;
}

/* ------------------------------------------------------------------ setup */

export function initTable() {
  const kf = document.createElement('style'); kf.textContent = KEYF; document.head.appendChild(kf);
  bridge.onChange(() => { if (TI && TI.status === 'waiting') renderWaiting(); });
  addEventListener('resize', () => { if (!TI?.view) return; const want = pickLayout(); if (want !== tplLay) { tpl = null; render(); } else fit(); });
  $('#chatBtn').addEventListener('click', () => document.body.classList.toggle('talk'));
  $('#talkClose').addEventListener('click', () => document.body.classList.remove('talk'));
  $('#rulesBtn').addEventListener('click', () => {
    const r = TI?.view?.rules ?? TI?.settings;
    if (r) void ask('Rules at this table', `<ul>${rulesSummary(r, TI?.seats.length ?? 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="pri" data-v="x">Close</button></div>`);
  });
  $('#gsay').addEventListener('submit', e => { e.preventDefault(); const i = $<HTMLInputElement>('#gmsg'); if (i.value.trim()) room?.send('chat', { text: i.value }); i.value = ''; });
  $('#gemo').addEventListener('click', e => { const b = e.target as HTMLElement; if (b.tagName === 'BUTTON') room?.send('chat', { text: b.textContent }); });
  $('#leaveBtn').addEventListener('click', async () => {
    if (TI?.status === 'playing' && (await ask('Leave the table?', '<p>A Clerk bot trades for you. In a ranked game this counts as your result.</p><div class="row"><button class="pri" data-v="go">Leave</button><button data-v="x">Stay</button></div>')) !== 'go') return;
    void leave();
  });
  $<HTMLSelectElement>('#wLvl').innerHTML = ([1, 2, 3, 4] as BotLevel[]).map(l => `<option value="${l}" ${l === 2 ? 'selected' : ''}>${BOT_LEVELS[l]}</option>`).join('');
  $('#wLeave').addEventListener('click', () => void leave());
  $('#wStart').addEventListener('click', () => room?.send('start'));
  $('#wBot').addEventListener('click', () => room?.send('addBot', { level: +$<HTMLSelectElement>('#wLvl').value }));
  $('#wSeats').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-rm]'); if (b) room?.send('removeSeat', { seat: +b.dataset.rm! }); });
  document.addEventListener('keydown', e => {
    if (!$('#play').classList.contains('on') || (e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'Escape') { document.body.classList.remove('talk'); ui.help = false; ui.sel = []; render(); }
    const v = TI?.view;
    if (!v || v.phase !== 'open') return;
    // B rings the bell, Enter shouts the picked cards.
    if ((e.key === 'b' || e.key === 'B') && v.myCorner) act({ t: 'ring' });
    if (e.key === 'Enter' && !v.myOffer?.length && ui.sel.length && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); act({ t: 'offer', ids: wildFirst(ui.sel) }); }
  });
  voice.onChange(() => render());
  renderEmpty();
}
