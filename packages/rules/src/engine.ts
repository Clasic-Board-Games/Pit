import { BYK, DECKS, MAX_OFFER, PENALTY, PER_CROP, SEAT_COLORS, WORDS, isWild, kindName } from './data.js';
import { BOT_SPEED, type LadderId, type Rules } from './modes.js';
import type { BotLevel, Crop, Kind } from './types.js';

export interface Card { id: number; c: Kind; /** Trade number this card arrived in (for the flip animation). */ fresh?: number }
export interface Offer { ids: number[]; n: number; at: number }

export interface PlayerStats { corners: number; bullCorners: number; doubles: number; trades: number; swapped: number; penalties: number; best: number; caught: number }

export interface Player {
  id: string; name: string; color: string; bot: boolean; level: BotLevel;
  hand: Card[]; score: number; offer: Offer | null; said: string;
  stats: PlayerStats;
  // bot memory
  next: number; goal: Crop | null; goalAt: number; goalN: number; dropped: Crop | null; ready: boolean;
}

export type Phase = 'deal' | 'open' | 'corner' | 'over';

export interface CornerInfo { k: Crop; kind: 'corner' | 'bull' | 'double'; value: number }
export interface Delta { who: number; total: number; lines: string[] }
export interface LastHand { who: number; corner: CornerInfo; title: string; deltas: Delta[]; cards: Kind[] }

/** Something to animate: cards dealt, a shout, a swap, the bell. */
export type Fx =
  | { id: number; type: 'deal'; order: number[]; dealer: number }
  | { id: number; type: 'shout'; who: number; n: number }
  | { id: number; type: 'trade'; a: number; b: number; n: number; tn: number }
  | { id: number; type: 'ring'; who: number };

export interface LogLine { n: number; text: string; seat: number }
export interface FinalSeat { seat: number; place: number; score: number }

export interface SeatInput { id: string; name: string; bot: boolean; level?: BotLevel }

export interface GameState {
  rules: Rules; ladder: LadderId | null; seed: number; rng: number;
  players: Player[]; crops: Crop[];
  phase: Phase; round: number; dealer: number; uid: number; tradeN: number;
  /** Clock time (ms) the market opens after a deal. */
  openAt: number; ringAt: number; goalTick: number;
  log: LogLine[]; logN: number; fx: Fx[]; fxN: number;
  last: LastHand | null; champ: number;
  startedAt: number; endedAt: number | null; endReason: string; final: FinalSeat[] | null;
  over: boolean;
}

/** Seconds of sorting time between the deal and the opening bell. */
export const OPEN_DELAY = 3600;

/* ------------------------------------------------------------------ random */

function rand(s: GameState) {
  // mulberry32: seeded so tests and replays are repeatable
  let t = (s.rng += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rnd = (s: GameState, n: number) => Math.floor(rand(s) * n);
function shuffle<T>(s: GameState, a: T[]) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ------------------------------------------------------------------ setup */

export function createGame(o: { players: SeatInput[]; rules: Rules; ladder: LadderId | null; seed?: number; now?: number }): GameState {
  const seed = o.seed ?? Math.floor(Math.random() * 2 ** 31);
  const n = o.players.length;
  const s: GameState = {
    rules: o.rules, ladder: o.ladder, seed, rng: seed,
    players: o.players.map((p, i) => ({
      id: p.id, name: p.name, color: SEAT_COLORS[i % SEAT_COLORS.length], bot: p.bot, level: p.level ?? 2,
      hand: [], score: 0, offer: null, said: '',
      stats: { corners: 0, bullCorners: 0, doubles: 0, trades: 0, swapped: 0, penalties: 0, best: 0, caught: 0 },
      next: 0, goal: null, goalAt: 0, goalN: 0, dropped: null, ready: false,
    })),
    crops: [], phase: 'deal', round: 0, dealer: n - 1, uid: 0, tradeN: 0,
    openAt: 0, ringAt: 0, goalTick: 0, log: [], logN: 0, fx: [], fxN: 0, last: null, champ: -1,
    startedAt: o.now ?? Date.now(), endedAt: null, endReason: '', final: null, over: false,
  };
  // As many commodities as players, picked at random from the chosen deck.
  const pool = DECKS[o.rules.deck].crops.slice();
  s.crops = shuffle(s, pool).slice(0, n).sort((a, b) => BYK[b].v - BYK[a].v);
  return s;
}

export function log(s: GameState, text: string, seat = -1) {
  s.log.push({ n: ++s.logN, text, seat });
  if (s.log.length > 60) s.log.shift();
}
function fx(s: GameState, e: any) {
  s.fx.push({ ...e, id: ++s.fxN });
  if (s.fx.length > 40) s.fx.shift();
}

export function counts(hand: Card[]) {
  const c: Partial<Record<Kind, number>> = {};
  for (const x of hand) c[x.c] = (c[x.c] ?? 0) + 1;
  return c;
}

const rank = (k: Kind) => (k === 'bull' ? 98 : k === 'bear' ? 99 : 100 - BYK[k].v);
/** Biggest groups first, Bull and Bear at the end. */
export function sortHand(p: Player) {
  const cnt = counts(p.hand);
  p.hand.sort((a, b) => {
    const sa = isWild(a.c) ? -1 : cnt[a.c]!, sb = isWild(b.c) ? -1 : cnt[b.c]!;
    if (sa !== sb) return sb - sa;
    if (a.c !== b.c) return rank(a.c) - rank(b.c);
    return a.id - b.id;
  });
}

/** Shuffle and deal: the dealer's left gets the first card. With the Bull and Bear in, two traders get ten. */
export function deal(s: GameState, now: number, delay = OPEN_DELAY) {
  if (s.over) return;
  const deck: Card[] = [];
  for (const k of s.crops) for (let i = 0; i < PER_CROP; i++) deck.push({ id: ++s.uid, c: k });
  if (s.rules.bullBear) { deck.push({ id: ++s.uid, c: 'bull' }); deck.push({ id: ++s.uid, c: 'bear' }); }
  shuffle(s, deck);
  for (const p of s.players) { p.hand = []; p.offer = null; p.said = ''; p.goal = null; p.dropped = null; p.ready = false; }
  const n = s.players.length, order: number[] = [];
  let i = (s.dealer + 1) % n;
  while (deck.length) { s.players[i].hand.push(deck.pop()!); order.push(i); i = (i + 1) % n; }
  s.players.forEach(sortHand);
  s.round++; s.phase = 'deal'; s.last = null; s.openAt = now + delay;
  for (const p of s.players) p.next = s.openAt + 300 + rnd(s, 900);
  log(s, `${s.players[s.dealer].name} deals hand ${s.round}.`, s.dealer);
  fx(s, { type: 'deal', order, dealer: s.dealer });
}

/* ------------------------------------------------------------------ trading */

export const byIds = (p: Player, ids: number[]) => ids.map(id => p.hand.find(c => c.id === id)).filter((c): c is Card => !!c);

/** 1 to 4 cards, all of one commodity. The Bull and Bear may ride along with any commodity. */
export function validOffer(cards: Card[]) {
  if (!cards.length || cards.length > MAX_OFFER) return false;
  let k: Kind | null = null;
  for (const c of cards) { if (isWild(c.c)) continue; if (k && k !== c.c) return false; k = c.c; }
  return true;
}

/** Opens the market once the sorting time is up. Returns true if it just opened. */
export function tick(s: GameState, now: number) {
  if (s.phase === 'deal' && s.round > 0 && now >= s.openAt) {
    s.phase = 'open';
    log(s, 'The bell rings. The market is open!');
    return true;
  }
  return false;
}

export function offer(s: GameState, seat: number, ids: number[], now: number): string | null {
  const p = s.players[seat];
  if (s.phase !== 'open') return 'The market is closed';
  const uniq = [...new Set(ids.map(Number))];
  const cards = byIds(p, uniq);
  if (cards.length !== uniq.length || !validOffer(cards)) return 'Offer 1 to 4 cards of one commodity';
  p.offer = { ids: cards.map(c => c.id), n: cards.length, at: now };
  p.said = WORDS[cards.length];
  fx(s, { type: 'shout', who: seat, n: cards.length });
  return null;
}

export function withdraw(s: GameState, seat: number) {
  const p = s.players[seat];
  p.offer = null; p.said = '';
}

/** Seat a takes seat b's offer. The bigger side lowers to the smaller count, as the rules allow. */
export function trade(s: GameState, a: number, b: number): string | null {
  if (s.phase !== 'open') return 'The market is closed';
  if (a === b) return 'Pick another trader';
  const A = s.players[a], B = s.players[b];
  if (!A?.offer || !B?.offer) return 'Both traders need an offer out';
  if (A.offer.n < B.offer.n) return `They want ${B.offer.n}: your offer is smaller`;
  const n = B.offer.n;
  const ga = byIds(A, A.offer.ids).slice(0, n), gb = byIds(B, B.offer.ids).slice(0, n);
  if (ga.length !== n || gb.length !== n) { A.offer = null; B.offer = null; return 'That offer is gone'; }
  const tn = ++s.tradeN;
  A.hand = A.hand.filter(c => !ga.includes(c));
  B.hand = B.hand.filter(c => !gb.includes(c));
  for (const c of gb) { c.fresh = tn; A.hand.push(c); }
  for (const c of ga) { c.fresh = tn; B.hand.push(c); }
  A.offer = null; B.offer = null; A.said = 'Done!'; B.said = 'Done!';
  sortHand(A); sortHand(B);
  A.stats.trades++; B.stats.trades++; A.stats.swapped += n; B.stats.swapped += n;
  log(s, `${A.name} and ${B.name} swap ${n} card${n > 1 ? 's' : ''}.`, a);
  fx(s, { type: 'trade', a, b, n, tn });
  return null;
}

/** The best corner in this hand, or null. Holding the Bear blocks every corner. */
export function corner(p: Player): CornerInfo | null {
  const c = counts(p.hand);
  if (c.bear) return null;
  let best: CornerInfo | null = null;
  for (const k of Object.keys(c) as Kind[]) {
    if (isWild(k)) continue;
    const v = BYK[k].v, m = c[k]!;
    let r: CornerInfo | null = null;
    if (m >= PER_CROP && c.bull) r = { k, kind: 'double', value: v * 2 };
    else if (m >= PER_CROP) r = { k, kind: 'corner', value: v };
    else if (m === PER_CROP - 1 && c.bull) r = { k, kind: 'bull', value: v };
    if (r && (!best || r.value > best.value)) best = r;
  }
  return best;
}

/** True when the only thing between this hand and a corner is the Bear. */
export function bearBlocks(p: Player) {
  const c = counts(p.hand);
  if (!c.bear) return false;
  return (Object.keys(c) as Kind[]).some(k => !isWild(k) && (c[k]! >= PER_CROP || (c[k] === PER_CROP - 1 && !!c.bull)));
}

export const cornerTitle = (cn: CornerInfo) => `${cn.kind === 'double' ? 'Double Bull Corner' : cn.kind === 'bull' ? 'Bull Corner' : 'Corner'} on ${BYK[cn.k].n}!`;

/** Ring the bell. Scores the hand and ends the game when someone reaches the target. */
export function ring(s: GameState, seat: number, now: number): string | null {
  if (s.phase !== 'open') return 'The market is closed';
  const p = s.players[seat], cn = corner(p);
  if (!cn) return bearBlocks(p) ? 'The Bear blocks your corner' : 'You need nine of a kind (or eight and the Bull)';
  s.phase = 'corner'; s.ringAt = now;
  const deltas: Delta[] = s.players.map((q, i) => {
    const d: Delta = { who: i, total: 0, lines: [] };
    if (i === seat) {
      d.total += cn.value;
      d.lines.push(`${cornerTitle(cn).replace('!', '')} +${cn.value}`);
    } else if (s.rules.bullBear) {
      const c = counts(q.hand);
      if (c.bull) { d.total -= PENALTY; d.lines.push(`Caught holding the Bull −${PENALTY}`); }
      if (c.bear) { d.total -= PENALTY; d.lines.push(`Caught holding the Bear −${PENALTY}`); }
      if (d.total) { q.stats.caught++; q.stats.penalties -= d.total; }
    }
    q.score += d.total; q.offer = null; q.said = '';
    return d;
  });
  p.stats.corners++;
  if (cn.kind === 'bull') p.stats.bullCorners++;
  if (cn.kind === 'double') p.stats.doubles++;
  p.stats.best = Math.max(p.stats.best, cn.value);
  const cards = p.hand.filter(c => c.c === cn.k || c.c === 'bull').map(c => c.c).slice(0, 10);
  s.last = { who: seat, corner: cn, title: cornerTitle(cn), deltas, cards };
  s.dealer = seat; // the winner deals next
  log(s, `${p.name} rings the bell: ${cornerTitle(cn)} (+${cn.value})`, seat);
  fx(s, { type: 'ring', who: seat });
  const top = Math.max(...s.players.map(q => q.score));
  if (top >= s.rules.target) {
    // Highest score wins; on a tie the trader who just cornered wins, then the earlier seat.
    let w = s.players[seat].score === top ? seat : s.players.findIndex(q => q.score === top);
    if (w < 0) w = seat;
    s.champ = w; s.over = true; s.phase = 'over'; s.endedAt = now;
    s.endReason = `${s.players[w].name} reaches ${s.players[w].score} points and wins the exchange.`;
    const order = s.players.map((q, i) => i).sort((a, b) => (b === w ? 1 : 0) - (a === w ? 1 : 0) || s.players[b].score - s.players[a].score || a - b);
    s.final = order.map((i, k) => ({ seat: i, place: k + 1, score: s.players[i].score }));
    log(s, s.endReason, w);
  }
  return null;
}

/* ------------------------------------------------------------------ bots */

function bestCount(p: Player) { const c = counts(p.hand); let m = 0; for (const k in c) if (!isWild(k as Kind)) m = Math.max(m, c[k as Kind]!); return m; }

/** Bots pick different commodities to chase, like real traders reading the table, and give up on one that isn't coming. */
function assignGoals(s: GameState, now: number) {
  const taken = new Set<Crop>();
  const order = s.players.map((_, i) => i).filter(i => s.players[i].bot);
  order.sort((a, b) => bestCount(s.players[b]) - bestCount(s.players[a]));
  for (const i of order) {
    const p = s.players[i], c = counts(p.hand);
    let best: Crop | null = null, bc = -1;
    for (const k of Object.keys(c) as Kind[]) {
      if (isWild(k) || taken.has(k)) continue;
      const sc = c[k]! + BYK[k].v / 1000 + (k === p.goal ? 1.2 : 0) - (k === p.dropped ? 3 : 0);
      if (sc > bc) { bc = sc; best = k; }
    }
    if (best !== p.goal) { p.goal = best; p.goalAt = now; p.goalN = best ? c[best] ?? 0 : 0; }
    if (best) taken.add(best);
  }
}

function botOffer(s: GameState, seat: number, now: number) {
  const p = s.players[seat], c = counts(p.hand);
  const groups = (Object.keys(c) as Kind[]).filter(k => k !== p.goal && !isWild(k));
  let ids: number[] = [];
  if (groups.length) {
    // The group closest to four, with some randomness, like a real table.
    const jit = groups.map(k => ({ k, w: c[k]! + rand(s) * 2 }));
    jit.sort((a, b) => b.w - a.w);
    const k = jit[0].k, m = Math.min(MAX_OFFER, c[k]!);
    const take = p.level === 1 && rand(s) < 0.4 ? 1 + rnd(s, m) : rand(s) < 0.7 ? m : 1 + rnd(s, m);
    ids = p.hand.filter(x => x.c === k).slice(0, take).map(x => x.id);
  }
  const gc = p.goal ? c[p.goal] ?? 0 : 0;
  // Sneak the Bear in; dump the Bull unless close to a corner (a Grain Baron hangs on to it longer).
  for (const x of p.hand) {
    if (ids.length >= MAX_OFFER) break;
    if (x.c === 'bear') ids.push(x.id);
    if (x.c === 'bull' && gc < (p.level >= 4 ? 5 : 6)) ids.push(x.id);
  }
  if (!ids.length) return false;
  return offer(s, seat, ids, now) === null;
}

/** Advance the bots. `speed` scales every bot (0 in tests means "as fast as the clock goes"). Returns true if anything changed. */
export function step(s: GameState, now: number, speed = 1): boolean {
  if (s.phase !== 'open') return false;
  let acted = false;
  const sp = (p: Player) => BOT_SPEED[p.level] * speed;
  if (!s.goalTick || now - s.goalTick > 900) {
    s.goalTick = now;
    assignGoals(s, now);
    for (const p of s.players) {
      if (!p.bot || !p.goal) continue;
      const c = counts(p.hand)[p.goal] ?? 0;
      if (c > p.goalN) { p.goalN = c; p.goalAt = now; }
      else if (now - p.goalAt > 14000 / sp(p)) { p.dropped = p.goal; p.goal = null; }
    }
  }
  const n = s.players.length;
  for (let i = 0; i < n; i++) {
    const p = s.players[i];
    if (!p.bot || now < p.next) continue;
    p.next = now + (450 + rnd(s, 1000)) / sp(p);
    if (corner(p)) {
      p.next = now + (250 + rnd(s, 600)) / sp(p);
      if (p.ready) { ring(s, i, now); return true; }
      p.ready = true; continue;
    }
    p.ready = false;
    if (!p.offer || (now - p.offer.at > 5200 / sp(p) && rand(s) < 0.5)) {
      withdraw(s, i);
      if (botOffer(s, i, now)) acted = true;
      continue;
    }
    // Look for a trader shouting the same count (or fewer, and lower ours to match).
    const cands: number[] = [];
    for (let j = 0; j < n; j++) if (j !== i && s.players[j].offer && s.players[j].offer!.n <= p.offer.n) cands.push(j);
    if (cands.length && rand(s) < 0.8) {
      cands.sort((a, b) => s.players[b].offer!.n - s.players[a].offer!.n);
      const j = cands[0];
      if (s.players[j].offer!.n === p.offer.n || rand(s) < 0.5) { if (trade(s, i, j) === null) acted = true; }
    }
  }
  return acted;
}

export { kindName };
