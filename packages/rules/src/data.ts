import type { Commodity, Crop, DeckId, Kind } from './types.js';

/** The commodities and their corner values. Modern deck: the first eight; the 1904 deck swaps in rye, hay and flax. */
export const COMS: Commodity[] = [
  { k: 'wheat', n: 'Wheat', v: 100, c: '#d9a63a', d: '#8a5a12' },
  { k: 'barley', n: 'Barley', v: 85, c: '#c9b06a', d: '#6e5a24' },
  { k: 'coffee', n: 'Coffee', v: 80, c: '#7a4a2a', d: '#3b2213' },
  { k: 'corn', n: 'Corn', v: 75, c: '#e8c23a', d: '#7a5e10' },
  { k: 'sugar', n: 'Sugar', v: 65, c: '#e9e2d0', d: '#6b6250' },
  { k: 'oats', n: 'Oats', v: 60, c: '#b89a5e', d: '#5e4a22' },
  { k: 'soy', n: 'Soybeans', v: 55, c: '#8fa24a', d: '#435218' },
  { k: 'orange', n: 'Oranges', v: 50, c: '#e8812a', d: '#7a3a0a' },
  { k: 'rye', n: 'Rye', v: 70, c: '#a4643a', d: '#4e2a12' },
  { k: 'hay', n: 'Hay', v: 50, c: '#b9c46a', d: '#55601e' },
  { k: 'flax', n: 'Flax', v: 40, c: '#6d8fc9', d: '#26406e' },
];
export const BYK = Object.fromEntries(COMS.map(c => [c.k, c])) as Record<Crop, Commodity>;

export const DECKS: Record<DeckId, { label: string; blurb: string; crops: Crop[]; max: number; bullBear: boolean }> = {
  modern: { label: 'Modern 8', blurb: 'Wheat, barley, coffee, corn, sugar, oats, soybeans and oranges. Three to eight traders.', crops: ['wheat', 'barley', 'coffee', 'corn', 'sugar', 'oats', 'soy', 'orange'], max: 8, bullBear: true },
  classic: { label: 'Classic 1904', blurb: 'The original seven: wheat, barley, corn, rye, oats, hay and flax. Three to seven traders.', crops: ['wheat', 'barley', 'corn', 'rye', 'oats', 'hay', 'flax'], max: 7, bullBear: false },
};

/** Cards of each commodity in play. Nine to a corner. */
export const PER_CROP = 9;
/** Most cards in one offer. */
export const MAX_OFFER = 4;
/** Points lost for being caught holding the Bull or the Bear when someone corners. */
export const PENALTY = 20;

export const kindName = (k: Kind) => (k === 'bull' ? 'Bull' : k === 'bear' ? 'Bear' : BYK[k].n);
export const isWild = (k: Kind): k is 'bull' | 'bear' => k === 'bull' || k === 'bear';
export const WORDS = ['', 'One!', 'Two! Two!', 'Three! Three!', 'Four! Four!'];
export const SEAT_COLORS = ['#c0392b', '#2e6fb5', '#3f8a3a', '#d99a1e', '#7d4fa3', '#1f8a8a', '#b5532a', '#5a6b7a'];
