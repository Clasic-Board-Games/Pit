import { DECKS } from './data.js';
import type { BotLevel, DeckId } from './types.js';

export type TargetId = 500 | 250;
export type LadderId = 'exchange';

/** Everything the host can set for a table. */
export interface Rules {
  deck: DeckId;
  /** Bull and Bear in the deck (on by default with the modern deck, off with the 1904 deck). */
  bullBear: boolean;
  /** Points that win. 500 is the full game; 250 is the short game and plays casual. */
  target: TargetId;
}

export interface TableSettings extends Rules { name: string; players: number; ranked: boolean }

export const TARGETS: Record<TargetId, { label: string; blurb: string; minutes: string; rankable: boolean }> = {
  500: { label: '500 points', blurb: 'The full game: first trader to 500 points wins.', minutes: '20–40', rankable: true },
  250: { label: '250 points', blurb: 'The short game: first to 250. Casual.', minutes: '10–20', rankable: false },
};
export const TARGET_IDS = [500, 250] as const;

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const maxPlayers = (deck: DeckId) => DECKS[deck].max;

export const BOT_LEVELS: Record<BotLevel, string> = { 1: 'Clerk', 2: 'Floor Trader', 3: 'Broker', 4: 'Grain Baron' };
export const BOT_BLURB: Record<BotLevel, string> = {
  1: 'Clerk: slow and polite, easy to read',
  2: 'Floor Trader: a steady pace, sneaks the Bear when it can',
  3: 'Broker: quick hands, drops a crop the moment someone else is hoarding it',
  4: 'Grain Baron: fast, sharp and holds the Bull for a big corner',
};
/** How fast each bot level trades (1 = the mockup's Lively pace). */
export const BOT_SPEED: Record<BotLevel, number> = { 1: 0.42, 2: 0.6, 3: 0.85, 4: 1.1 };

export const LADDERS: Record<LadderId, { label: string; desc: string; players: number }> = {
  exchange: { label: 'Exchange ladder', desc: 'The full 500-point game, either deck, three to eight traders.', players: 5 },
};

export function sanitizeRules(input: any): Rules {
  const deck: DeckId = input?.deck === 'classic' ? 'classic' : 'modern';
  const t = Number(input?.target);
  const target = (TARGET_IDS as readonly number[]).includes(t) ? (t as TargetId) : 500;
  const bullBear = typeof input?.bullBear === 'boolean' ? input.bullBear : DECKS[deck].bullBear;
  return { deck, bullBear, target };
}

export function sanitizeTable(input: any): TableSettings {
  const rules = sanitizeRules(input);
  const name = String(input?.name ?? 'Trading table').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'Trading table';
  const p = Math.round(Number(input?.players));
  const players = p >= MIN_PLAYERS && p <= maxPlayers(rules.deck) ? p : Math.min(5, maxPlayers(rules.deck));
  return { ...rules, name, players, ranked: input?.ranked !== false };
}

/** Only the full 500-point game is ranked. */
export function ladderFor(r: Rules, players: number): LadderId | null {
  void players;
  return TARGETS[r.target].rankable ? 'exchange' : null;
}

/** Plain-language summary of the rules, shown before joining a table. */
export function rulesSummary(r: Rules, players = 5): string[] {
  const d = DECKS[r.deck];
  return [
    `Goal: ${TARGETS[r.target].blurb}`,
    `Deck: ${d.label}. ${players} traders, so ${players} commodities are picked at random, nine cards each${r.bullBear ? ', plus the Bull and the Bear' : ''}.`,
    `Everyone gets nine cards${r.bullBear ? ' (two traders get ten)' : ''}. No turns: pick 1 to 4 cards of one commodity, shout the number and swap face down with anyone shouting the same number.`,
    'Hold all nine of one commodity and ring the bell to corner it and score its value.',
    r.bullBear ? 'The Bull is wild: eight plus the Bull is a Bull Corner, nine plus the Bull scores double. You can\'t corner holding the Bear. Caught with either when the bell rings: lose 20 each.' : 'No Bull or Bear at this table: only straight corners.',
    'The trader who corners deals the next hand.',
  ];
}
