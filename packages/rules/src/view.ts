import { bearBlocks, corner, type CornerInfo, type FinalSeat, type Fx, type GameState, type LastHand, type LogLine, type Phase } from './engine.js';
import type { LadderId, Rules } from './modes.js';
import type { BotLevel, Crop, Kind } from './types.js';

export interface SeatView {
  name: string; color: string; bot: boolean; level: BotLevel | null; score: number;
  /** Cards in hand (faces stay hidden). */
  cards: number;
  /** How many cards this trader is shouting, 0 for none. */
  offer: number;
}

export interface HandCardView { id: number; c: Kind; fresh: number }

export interface GameView {
  rules: Rules; ladder: LadderId | null; crops: Crop[]; phase: Phase; round: number; dealer: number;
  /** Milliseconds until the market opens (when phase is 'deal'). */
  opensIn: number;
  players: SeatView[]; log: LogLine[]; fx: Fx[]; fxN: number; tradeN: number;
  last: LastHand | null; over: boolean; champ: number; final: FinalSeat[] | null; endReason: string;
  /** Your seat's cards and offer (null for others). */
  hand: HandCardView[] | null; myOffer: number[] | null; myCorner: CornerInfo | null; bearBlocks: boolean;
  you: number | null;
}

export function viewFor(s: GameState, seat: number | null, now: number): GameView {
  const mine = seat !== null && seat >= 0 && s.players[seat] ? s.players[seat] : null;
  return {
    rules: s.rules, ladder: s.ladder, crops: s.crops, phase: s.phase, round: s.round, dealer: s.dealer,
    opensIn: s.phase === 'deal' ? Math.max(0, s.openAt - now) : 0,
    players: s.players.map(p => ({ name: p.name, color: p.color, bot: p.bot, level: p.bot ? p.level : null, score: p.score, cards: p.hand.length, offer: s.phase === 'open' && p.offer ? p.offer.n : 0 })),
    log: s.log.slice(-40), fx: s.fx.slice(-24), fxN: s.fxN, tradeN: s.tradeN,
    last: s.last, over: s.over, champ: s.champ, final: s.final, endReason: s.endReason,
    hand: mine ? mine.hand.map(c => ({ id: c.id, c: c.c, fresh: c.fresh ?? 0 })) : null,
    myOffer: mine?.offer ? mine.offer.ids.slice() : null,
    myCorner: mine ? corner(mine) : null, bearBlocks: mine ? bearBlocks(mine) : false,
    you: mine ? seat : null,
  };
}
