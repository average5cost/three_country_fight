import type { GameModeId, ModeMetadata, PlayerRole } from '@sgs/shared';
import type { PlayerState } from '../core/types.js';

export interface SeatAssignment {
  seatIndex: number;
  role: PlayerRole;
  team: string;
  roleVisibleToAll: boolean;
  extraMaxHp: number;
}

export interface VictoryCheckResult {
  finished: boolean;
  winnerSeats: number[];
  winnerText: string | null;
}

export interface KillEffect {
  targetSeat: number;
  drawCards?: number;
  discardAllHandAndEquip?: boolean;
  log?: string;
}

/**
 * 游戏模式策略接口（GameModeStrategy）：
 * 将人数、身份分配、主公加血、初始发牌、阵营判定、击杀奖惩与胜负判定全部收口到模式层，
 * 以便从 1v1 平滑扩展到 2v2、5人身份场、8人身份场。
 */
export interface GameModeStrategy {
  readonly metadata: ModeMetadata;
  assignSeats(playerCount: number, rng?: () => number): SeatAssignment[];
  getInitialHandCount(seat: SeatAssignment, seatIndex: number): number;
  getFirstTurnSeat(assignments: SeatAssignment[]): number;
  getDrawCountModifier?(seatIndex: number, turnNumber: number): { delta: number; log?: string } | null;
  areAllies(a: PlayerState, b: PlayerState): boolean;
  canAssistDying(helper: PlayerState, dying: PlayerState): boolean;
  checkVictory(players: PlayerState[]): VictoryCheckResult;
  onPlayerKilled?(
    killer: PlayerState | null,
    victim: PlayerState,
    players: PlayerState[],
  ): KillEffect[];
}
