import type { GameState, LadderId, Rules } from '@bushel/rules';

/** One finished match, as sent to the launcher. Schema documented in docs/launcher-sync.md. */
export interface MatchResult {
  schema: 1;
  matchId: string;
  game: string;
  ranked: boolean;
  ladder: LadderId | null;
  tableName: string;
  rules: Rules;
  startedAt: string;
  endedAt: string;
  endReason: string;
  /** Hands played. */
  rounds: number;
  seed: number;
  seats: SeatResult[];
}

export interface SeatResult {
  seat: number;
  /** Launcher player id, or null for a bot seat. */
  playerId: string | null;
  displayName: string;
  bot: boolean;
  botLevel: number | null;
  /** 1 = winner (first to the target), the rest by score. */
  place: number;
  /** Final points (the launcher's shared score field; never below 0 here, the real score is in stats.points). */
  finalCash: number;
  /** Always 0: Bushel & Bell has no turns. */
  timedOutTurns: number;
  /** The player left or dropped and a bot finished the game for them. */
  leftEarly: boolean;
  /** Extra per-seat stats. The launcher stores every numeric key; its manifest decides which it shows. */
  stats: {
    won: number; points: number; corners: number; bullCorners: number; doubleCorners: number; bestCorner: number;
    trades: number; cardsSwapped: number; caught: number; penalties: number;
  };
}

export interface SeatMeta { bot: boolean; left: boolean }

export function buildResult(opts: { matchId: string; game: string; tableName: string; state: GameState; seats: SeatMeta[] }): MatchResult {
  const { state: s } = opts;
  if (!s.over || !s.final) throw new Error('Game is not over');
  return {
    schema: 1,
    matchId: opts.matchId,
    game: opts.game,
    ranked: s.ladder !== null,
    ladder: s.ladder,
    tableName: opts.tableName,
    rules: s.rules,
    startedAt: new Date(s.startedAt).toISOString(),
    endedAt: new Date(s.endedAt ?? Date.now()).toISOString(),
    endReason: s.endReason,
    rounds: s.round,
    seed: s.seed,
    seats: s.final.map(f => {
      const p = s.players[f.seat], m = opts.seats[f.seat], bot = m ? m.bot : p.bot;
      return {
        seat: f.seat, playerId: bot ? null : p.id, displayName: p.name, bot, botLevel: bot ? p.level : null,
        place: f.place, finalCash: Math.max(0, p.score), timedOutTurns: 0, leftEarly: m?.left ?? false,
        stats: {
          won: f.place === 1 ? 1 : 0, points: p.score, corners: p.stats.corners, bullCorners: p.stats.bullCorners, doubleCorners: p.stats.doubles,
          bestCorner: p.stats.best, trades: p.stats.trades, cardsSwapped: p.stats.swapped, caught: p.stats.caught, penalties: p.stats.penalties,
        },
      };
    }).sort((a, b) => a.seat - b.seat),
  };
}
