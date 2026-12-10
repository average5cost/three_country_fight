import type { DraftMode, GameModeId, ServerMessage } from '@sgs/shared';
import type { GameEngine } from '../engine/core/gameEngine.js';
import type { HeroDraftService } from '../engine/draft/heroDraftService.js';
import type { SeatAssignment } from '../engine/modes/base.js';

export interface ClientSession {
  id: string;
  send: (msg: ServerMessage) => void;
  roomId: string | null;
  seatIndex: number | null;
}

export interface RoomSeat {
  seatIndex: number;
  name: string;
  isAI: boolean;
  connected: boolean;
  client: ClientSession | null;
}

export interface GameRoom {
  roomId: string;
  modeId: GameModeId;
  draftMode: DraftMode;
  maxPlayers: number;
  hostSeat: number;
  status: 'waiting' | 'drafting' | 'playing' | 'finished';
  seats: RoomSeat[];
  draftAssignments: SeatAssignment[] | null;
  draft: HeroDraftService | null;
  engine: GameEngine | null;
  aiTimer: ReturnType<typeof setTimeout> | null;
  startedAt: string | null;
  recordSaved: boolean;
}
