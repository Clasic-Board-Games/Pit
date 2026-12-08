/** A commodity key. Which ones are in play depends on the deck and the number of players. */
export type Crop = 'wheat' | 'barley' | 'coffee' | 'corn' | 'sugar' | 'oats' | 'soy' | 'orange' | 'rye' | 'hay' | 'flax';
/** Every card face: a commodity, the Bull (wild, helps a corner) or the Bear (blocks a corner). */
export type Kind = Crop | 'bull' | 'bear';
export type DeckId = 'modern' | 'classic';

export interface Commodity { k: Crop; n: string; v: number; c: string; d: string }

/** Bot strength: 1 Clerk, 2 Floor Trader, 3 Broker, 4 Grain Baron. Higher levels trade faster and smarter. */
export type BotLevel = 1 | 2 | 3 | 4;
