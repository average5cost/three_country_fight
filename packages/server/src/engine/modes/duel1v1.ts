import type { PlayerState } from '../core/types.js';
import type { GameModeStrategy, SeatAssignment, VictoryCheckResult } from './base.js';

export class Duel1v1Mode implements GameModeStrategy {
  readonly metadata = {
    id: 'duel_1v1' as const,
    name: '1v1 单挑场',
    playerCount: 2,
    implemented: true,
    desc: '双人对决（支持人机对战与宿舍局域网双人联机），先击败对手者获胜',
  };

  assignSeats(): SeatAssignment[] {
    return [
      { seatIndex: 0, role: 'duelist', team: 'p0', roleVisibleToAll: true, extraMaxHp: 0 },
      { seatIndex: 1, role: 'duelist', team: 'p1', roleVisibleToAll: true, extraMaxHp: 0 },
    ];
  }

  getInitialHandCount(): number {
    return 4;
  }

  getFirstTurnSeat(): number {
    return 0;
  }

  areAllies(a: PlayerState, b: PlayerState): boolean {
    return a.seatIndex === b.seatIndex;
  }

  canAssistDying(helper: PlayerState, dying: PlayerState): boolean {
    // 1v1 中仅濒死者本人自救
    return helper.seatIndex === dying.seatIndex;
  }

  checkVictory(players: PlayerState[]): VictoryCheckResult {
    const alive = players.filter((p) => p.alive);
    if (alive.length <= 1) {
      if (alive.length === 1) {
        const winner = alive[0];
        return {
          finished: true,
          winnerSeats: [winner.seatIndex],
          winnerText: `${winner.name} 获得胜利！`,
        };
      }
      return {
        finished: true,
        winnerSeats: [],
        winnerText: '双方同归于尽，平局！',
      };
    }
    return { finished: false, winnerSeats: [], winnerText: null };
  }
}
