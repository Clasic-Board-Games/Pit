import { describe, expect, it } from 'vitest';
import {
  BYK, DECKS, OPEN_DELAY, corner, bearBlocks, createGame, deal, offer, ring, sanitizeTable, step, tick, trade, validOffer, viewFor, withdraw,
  type Card, type GameState, type Kind, type Rules, type SeatInput,
} from '../src/index.js';

const seats = (n: number, bots = true): SeatInput[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, bot: bots, level: (1 + (i % 4)) as 1 | 2 | 3 | 4 }));
const R = (r: Partial<Rules> = {}): Rules => ({ deck: 'modern', bullBear: true, target: 500, ...r });
let uid = 1000;
const cards = (...ks: [Kind, number][]): Card[] => ks.flatMap(([k, n]) => Array.from({ length: n }, () => ({ id: ++uid, c: k })));

function opened(n = 4, bots = false, r: Partial<Rules> = {}, seed = 7) {
  const s = createGame({ players: seats(n, bots), rules: R(r), ladder: 'exchange', seed, now: 0 });
  deal(s, 0);
  tick(s, OPEN_DELAY);
  return s;
}

describe('the deal', () => {
  it('uses one commodity per trader, nine cards each, from the chosen deck', () => {
    for (const deck of ['modern', 'classic'] as const) {
      for (let n = 3; n <= DECKS[deck].max; n++) {
        const s = createGame({ players: seats(n), rules: R({ deck, bullBear: false }), ladder: null, seed: n });
        expect(s.crops.length).toBe(n);
        expect(new Set(s.crops).size).toBe(n);
        s.crops.forEach(k => expect(DECKS[deck].crops).toContain(k));
        deal(s, 0);
        expect(s.players.every(p => p.hand.length === 9)).toBe(true);
      }
    }
  });
  it('gives two traders ten cards when the Bull and Bear are in', () => {
    const s = createGame({ players: seats(5), rules: R(), ladder: null, seed: 3 });
    deal(s, 0);
    const lens = s.players.map(p => p.hand.length).sort((a, b) => a - b);
    expect(lens).toEqual([9, 9, 9, 10, 10]);
    const all = s.players.flatMap(p => p.hand.map(c => c.c));
    expect(all.filter(k => k === 'bull').length).toBe(1);
    expect(all.filter(k => k === 'bear').length).toBe(1);
    // the dealer's left is dealt first, so they get one of the tens
    expect(s.players[(s.dealer + 1) % 5].hand.length).toBe(10);
  });
  it('keeps the market shut while traders sort their hands', () => {
    const s = createGame({ players: seats(3, false), rules: R(), ladder: null, seed: 1, now: 0 });
    deal(s, 0);
    const p = s.players[0];
    expect(offer(s, 0, [p.hand[0].id], 10)).toMatch(/closed/);
    expect(tick(s, OPEN_DELAY - 1)).toBe(false);
    expect(tick(s, OPEN_DELAY)).toBe(true);
    expect(offer(s, 0, [p.hand[0].id], OPEN_DELAY)).toBeNull();
  });
});

describe('offers and swaps', () => {
  it('allows 1 to 4 cards of one commodity, with the Bull and Bear riding along', () => {
    expect(validOffer(cards(['wheat', 2]))).toBe(true);
    expect(validOffer(cards(['wheat', 3], ['bear', 1]))).toBe(true);
    expect(validOffer(cards(['wheat', 1], ['corn', 1]))).toBe(false);
    expect(validOffer(cards(['wheat', 5]))).toBe(false);
    expect(validOffer([])).toBe(false);
  });
  it('swaps face down between matching shouts, and the bigger side lowers to match', () => {
    const s = opened(3);
    const [a, b] = s.players;
    a.hand = cards(['wheat', 3], ['corn', 6]); b.hand = cards(['corn', 2], ['oats', 7]);
    expect(offer(s, 0, a.hand.filter(c => c.c === 'wheat').map(c => c.id), 1)).toBeNull();
    expect(offer(s, 1, b.hand.filter(c => c.c === 'corn').map(c => c.id), 1)).toBeNull();
    // b offers 2, a offers 3: b can't take a bigger offer, but a can lower to 2
    expect(trade(s, 1, 0)).toMatch(/smaller/);
    expect(trade(s, 0, 1)).toBeNull();
    expect(a.hand.filter(c => c.c === 'corn').length).toBe(8);
    expect(a.hand.filter(c => c.c === 'wheat').length).toBe(1);
    expect(b.hand.filter(c => c.c === 'wheat').length).toBe(2);
    expect([a.hand.length, b.hand.length]).toEqual([9, 9]);
    expect(a.offer).toBeNull();
    expect(s.fx.at(-1)).toMatchObject({ type: 'trade', a: 0, b: 1, n: 2 });
  });
  it('lets a trader take an offer back', () => {
    const s = opened(3);
    const p = s.players[0];
    offer(s, 0, [p.hand[0].id], 1);
    withdraw(s, 0);
    expect(p.offer).toBeNull();
    expect(trade(s, 1, 0)).toMatch(/offer/);
  });
});

describe('corners and scoring', () => {
  it('reads straight, Bull and Double Bull corners, and the Bear blocks them', () => {
    const p = createGame({ players: seats(3), rules: R(), ladder: null }).players[0];
    p.hand = cards(['wheat', 9]);
    expect(corner(p)).toMatchObject({ k: 'wheat', kind: 'corner', value: 100 });
    p.hand = cards(['coffee', 8], ['bull', 1]);
    expect(corner(p)).toMatchObject({ k: 'coffee', kind: 'bull', value: 80 });
    p.hand = cards(['corn', 9], ['bull', 1]);
    expect(corner(p)).toMatchObject({ kind: 'double', value: 150 });
    p.hand = cards(['wheat', 9], ['bear', 1]);
    expect(corner(p)).toBeNull();
    expect(bearBlocks(p)).toBe(true);
    p.hand = cards(['wheat', 9], ['oats', 1]); // a tenth card doesn't matter
    expect(corner(p)?.value).toBe(100);
    p.hand = cards(['wheat', 7], ['bull', 1], ['oats', 1]);
    expect(corner(p)).toBeNull();
  });
  it('charges 20 to anyone caught with the Bull or the Bear, and the winner deals next', () => {
    const s = opened(4);
    const [a, b, c, d] = s.players;
    a.hand = cards(['barley', 9]); b.hand = cards(['wheat', 8], ['bull', 1]); c.hand = cards(['oats', 8], ['bear', 1], ['corn', 1]); d.hand = cards(['corn', 8], ['oats', 1]);
    expect(ring(s, 3, 5)).toMatch(/nine/);
    expect(ring(s, 0, 5)).toBeNull();
    expect(s.players.map(p => p.score)).toEqual([85, -20, -20, 0]);
    expect(s.dealer).toBe(0);
    expect(s.phase).toBe('corner');
    expect(s.last?.title).toBe('Corner on Barley!');
    expect(offer(s, 1, [b.hand[0].id], 6)).toMatch(/closed/);
  });
  it('has no penalties without the Bull and Bear', () => {
    const s = opened(3, false, { bullBear: false });
    s.players[0].hand = cards(['wheat', 9]);
    s.players[1].hand = cards(['corn', 8], ['bear', 1]);
    ring(s, 0, 1);
    expect(s.players[1].score).toBe(0);
  });
  it('ends the game at the target and places by score', () => {
    const s = opened(3, false, { target: 250 });
    s.players[1].score = 200; s.players[2].score = 240;
    s.players[1].hand = cards(['wheat', 9]);
    ring(s, 1, 1);
    expect(s.over).toBe(true);
    expect(s.champ).toBe(1);
    expect(s.final!.map(f => f.seat)).toEqual([1, 2, 0]);
    deal(s, 2);
    expect(s.round).toBe(1); // no more deals once it's over
  });
});

describe('views', () => {
  it('hides other hands and shows only offer counts', () => {
    const s = opened(4);
    offer(s, 1, [s.players[1].hand[0].id], 1);
    const v = viewFor(s, 0, 1);
    expect(v.hand!.length).toBe(s.players[0].hand.length);
    expect(v.players[1]).toMatchObject({ offer: 1, cards: s.players[1].hand.length });
    expect(JSON.stringify(v.players)).not.toContain('"c":');
    expect(viewFor(s, null, 1).hand).toBeNull();
  });
  it('sanitizes table settings', () => {
    expect(sanitizeTable({ deck: 'classic', players: 8 })).toMatchObject({ deck: 'classic', players: 5, bullBear: false, target: 500 });
    expect(sanitizeTable({ deck: 'nope', players: 8, target: 250, bullBear: false })).toMatchObject({ deck: 'modern', players: 8, bullBear: false, target: 250 });
  });
});

describe('bots', () => {
  function play(s: GameState, maxMs = 3_000_000) {
    let now = 0;
    deal(s, now);
    let hands = 0;
    while (!s.over && now < maxMs) {
      now += 50;
      tick(s, now);
      step(s, now, 1);
      if (s.phase === 'corner') { hands++; deal(s, now + 1000); now += 1000; }
    }
    return { now, hands };
  }
  it('play whole games to the end without getting stuck, at every table size', () => {
    for (let n = 3; n <= 8; n++) {
      const s = createGame({ players: seats(n), rules: R({ target: 250 }), ladder: null, seed: 100 + n, now: 0 });
      const r = play(s);
      expect(s.over, `${n} players`).toBe(true);
      expect(s.final!.length).toBe(n);
      expect(r.hands).toBeGreaterThan(0);
      // the deck is conserved through every swap
      const total = s.players.reduce((a, p) => a + p.hand.length, 0);
      expect(total).toBe(n * 9 + 2);
    }
  });
  it('keep each commodity at nine cards through a hand', () => {
    const s = createGame({ players: seats(5), rules: R({ deck: 'classic', bullBear: true }), ladder: null, seed: 9, now: 0 });
    deal(s, 0);
    for (let now = OPEN_DELAY; now < OPEN_DELAY + 60000 && s.phase !== 'corner'; now += 50) { tick(s, now); step(s, now); }
    const all = s.players.flatMap(p => p.hand.map(c => c.c));
    for (const k of s.crops) expect(all.filter(x => x === k).length).toBe(9);
    expect(BYK[s.crops[0]].v).toBeGreaterThanOrEqual(BYK[s.crops.at(-1)!].v);
  });
});
