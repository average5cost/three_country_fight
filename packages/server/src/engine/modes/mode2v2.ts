import type { PlayerState } from '../core/types.js';
import type { GameModeStrategy, KillEffect, SeatAssignment, VictoryCheckResult } from './base.js';

/**
 * 2v2 阵营场策略：
 * 座位 0、3 为暖色方（team_a），座位 1、2 为冷色方（team_b）；
 * 一号位首回合少摸 1 张牌；任意角色阵亡且对局未结束时，存活队友摸 1 张牌。
 */
export class Mode2v2Strategy implements GameModeStrategy {
  readonly metadata = {
    id: 'mode_2v2' as const,
    name: '2v2 阵营场',
    playerCount: 4,
    implemented: true,
    desc: '暖色（1/4位）vs 冷色（2/3位），一号位首回合少摸 1 牌，队友阵亡存活队友补 1 牌',
  };

  assignSeats(): SeatAssignment[] {
    return [
      { seatIndex: 0, role: 'team_a', team: 'team_a', roleVisibleToAll: true, extraMaxHp: 0 },
      { seatIndex: 1, role: 'team_b', team: 'team_b', roleVisibleToAll: true, extraMaxHp: 0 },
      { seatIndex: 2, role: 'team_b', team: 'team_b', roleVisibleToAll: true, extraMaxHp: 0 },
      { seatIndex: 3, role: 'team_a', team: 'team_a', roleVisibleToAll: true, extraMaxHp: 0 },
    ];
  }

  getInitialHandCount(): number {
    return 4;
  }

  getFirstTurnSeat(): number {
    return 0;
  }

  getDrawCountModifier(seatIndex: number, turnNumber: number) {
    if (seatIndex === 0 && turnNumber === 1) {
      return { delta: -1, log: '2v2 先手平衡：一号位首回合少摸 1 张牌。' };
    }
    return null;
  }

  areAllies(a: PlayerState, b: PlayerState): boolean {
    return a.team === b.team;
  }

  canAssistDying(helper: PlayerState, dying: PlayerState): boolean {
    return helper.team === dying.team;
  }

  onPlayerKilled(
    _killer: PlayerState | null,
    victim: PlayerState,
    players: PlayerState[],
  ): KillEffect[] {
    const teammate = players.find(
      (p) => p.alive && p.team === victim.team && p.seatIndex !== victim.seatIndex,
    );
    if (!teammate) return [];
    return [
      {
        targetSeat: teammate.seatIndex,
        drawCards: 1,
        log: `2v2 队友阵亡补偿：${teammate.name}摸了 1 张牌！`,
      },
    ];
  }

  checkVictory(players: PlayerState[]): VictoryCheckResult {
    const aliveA = players.filter((p) => p.alive && p.team === 'team_a');
    const aliveB = players.filter((p) => p.alive && p.team === 'team_b');
    if (aliveA.length === 0) {
      return {
        finished: true,
        winnerSeats: players.filter((p) => p.team === 'team_b').map((p) => p.seatIndex),
        winnerText: '冷色方获得胜利！',
      };
    }
    if (aliveB.length === 0) {
      return {
        finished: true,
        winnerSeats: players.filter((p) => p.team === 'team_a').map((p) => p.seatIndex),
        winnerText: '暖色方获得胜利！',
      };
    }
    return { finished: false, winnerSeats: [], winnerText: null };
  }
}
