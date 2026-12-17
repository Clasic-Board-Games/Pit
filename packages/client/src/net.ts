import { Client, type Room } from 'colyseus.js';
import type { BotLevel, GameView, TableSettings } from '@bushel/rules';
import { getToken } from './auth.js';
import { SERVER_WS } from './config.js';

export const client = new Client(SERVER_WS);
const authed = () => { client.auth.token = getToken(); return client; };

export interface SeatInfo { id: string; name: string; bot: boolean; level: string | null; connected: boolean; autopilot: boolean; host: boolean }
export interface TableInfo {
  roomId: string; matchId: string; status: 'waiting' | 'playing' | 'over'; hostId: string; settings: TableSettings; ladder: string | null;
  summary: string[]; botLevel: BotLevel | 'mix'; seats: SeatInfo[];
  you: number | null; view: GameView | null;
  /** Milliseconds until the next hand is dealt automatically (0 when not waiting). */
  nextIn: number;
}
export interface ChatLine { at: number; id: string; name: string; text: string; sys?: boolean }
export interface RoomListing { roomId: string; name: string; clients: number; maxClients: number; metadata: any }

const RKEY = 'bb-reconnect';
export const remember = (room: Room) => sessionStorage.setItem(RKEY, room.reconnectionToken);
export const forget = () => sessionStorage.removeItem(RKEY);

export const net = {
  joinLobby: () => authed().joinOrCreate('lobby'),
  createTable: (settings: Partial<TableSettings>, botLevel: BotLevel | 'mix') => authed().create('table', { settings, botLevel }),
  /** Join an open quick table on that ladder (seen in the lobby list), or open a new one. */
  quickMatch(ladder: string, players: number, botLevel: BotLevel | 'mix', open: RoomListing[]) {
    const m = open.find(r => r.metadata?.quick && r.metadata.ladder === ladder && r.metadata.players === players && r.metadata.status === 'waiting' && r.metadata.seated.filter((s: any) => !s.bot).length < r.metadata.players);
    return m ? authed().joinById(m.roomId) : authed().create('table', { quickLadder: ladder, settings: { players }, botLevel });
  },
  joinTable: (roomId: string, spectate = false) => authed().joinById(roomId, { spectate }),
  async resume(): Promise<Room | null> {
    const t = sessionStorage.getItem(RKEY);
    if (!t) return null;
    try { return await authed().reconnect(t); } catch { forget(); return null; }
  },
};
