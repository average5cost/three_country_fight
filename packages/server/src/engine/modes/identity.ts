import type { PlayerRole } from '@sgs/shared';
import type { PlayerState } from '../core/types.js';
import type { GameModeStrategy, KillEffect, SeatAssignment, VictoryCheckResult } from './base.js';

/**
 * 身份场通用策略基类（5人场：1主1忠2反1内；8人场：1主2忠4反1内）。
 * 完整定义主公+1体力上限、击杀反贼摸3张、主公误杀忠臣弃全牌以及身份胜负判定逻辑，
 * 后续前端开放多座位环形桌与选身份流程后即可直接启用。
 */
export abstract class BaseIdentityMode implements GameModeStrategy {
  abstract readonly metadata: GameModeStrategy['metadata'];
  protected abstract readonly rolesTemplate: PlayerRole[];

  assignSeats(_playerCount: number, rng: () => number = Math.random): SeatAssignment[] {
    const roles = [...this.rolesTemplate];
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }
    return roles.map((role, seatIndex) => ({
      seatIndex,
      role,
      team: role === 'lord' || role === 'loyalist' ? 'imperial' : role,
      roleVisibleToAll: role === 'lord',
      extraMaxHp: role === 'lord' ? 1 : 0,
    }));
  }

  getInitialHandCount(): number {
    return 4;
  }

  getFirstTurnSeat(assignments: SeatAssignment[]): number {
    const lord = assignments.find((a) => a.role === 'lord');
    return lord ? lord.seatIndex : 0;
  }

  areAllies(a: PlayerState, b: PlayerState): boolean {
    if (a.seatIndex === b.seatIndex) return true;
    const imperial = (r: PlayerRole) => r === 'lord' || r === 'loyalist';
    if (imperial(a.role) && imperial(b.role)) return true;
    if (a.role === 'rebel' && b.role === 'rebel') return true;
    return false;
  }

  canAssistDying(): boolean {
    // 身份场全场任意存活角色都可在濒死时决定是否出【桃】
    return true;
  }

  onPlayerKilled(killer: PlayerState | null, victim: PlayerState): KillEffect[] {
    if (!killer || !killer.alive || killer.seatIndex === victim.seatIndex) return [];
    if (victim.role === 'rebel') {
      return [
        {
          targetSeat: killer.seatIndex,
          drawCards: 3,
          log: `${killer.name}击杀反贼，摸 3 张牌！`,
        },
      ];
    }
    if (killer.role === 'lord' && victim.role === 'loyalist') {
      return [
        {
          targetSeat: killer.seatIndex,
          discardAllHandAndEquip: true,
          log: `主公误杀忠臣，弃置全部手牌与装备！`,
        },
      ];
    }
    return [];
  }

  checkVictory(players: PlayerState[]): VictoryCheckResult {
    const lord = players.find((p) => p.role === 'lord');
    const alive = players.filter((p) => p.alive);
    const aliveRebels = alive.filter((p) => p.role === 'rebel');
    const aliveRenegades = alive.filter((p) => p.role === 'renegade');

    if (lord && !lord.alive) {
      if (alive.length === 1 && alive[0].role === 'renegade') {
        return {
          finished: true,
          winnerSeats: [alive[0].seatIndex],
          winnerText: '内奸获得胜利！',
        };
      }
      return {
        finished: true,
        winnerSeats: players.filter((p) => p.role === 'rebel').map((p) => p.seatIndex),
        winnerText: '反贼阵营获得胜利！',
      };
    }

    if (aliveRebels.length === 0 && aliveRenegades.length === 0) {
      return {
        finished: true,
        winnerSeats: players
          .filter((p) => p.role === 'lord' || p.role === 'loyalist')
          .map((p) => p.seatIndex),
        winnerText: '主公与忠臣获得胜利！',
      };
    }

    return { finished: false, winnerSeats: [], winnerText: null };
  }
}

export class Identity5Mode extends BaseIdentityMode {
  readonly metadata = {
    id: 'identity_5' as const,
    name: '5人身份场',
    playerCount: 5,
    implemented: true,
    desc: '1主1忠2反1内，主公明置+1血，击杀反贼摸 3 牌，主公杀忠臣弃置全部手牌与装备',
  };

  protected readonly rolesTemplate: PlayerRole[] = [
    'lord',
    'loyalist',
    'rebel',
    'rebel',
    'renegade',
  ];
}

export class Identity8Mode extends BaseIdentityMode {
  readonly metadata = {
    id: 'identity_8' as const,
    name: '8人身份场（军八）',
    playerCount: 8,
    implemented: true,
    desc: '1主2忠4反1内经典军八，含主公+1血、环形八座距离、反贼摸 3 牌与主杀忠弃全牌',
  };

  protected readonly rolesTemplate: PlayerRole[] = [
    'lord',
    'loyalist',
    'loyalist',
    'rebel',
    'rebel',
    'rebel',
    'rebel',
    'renegade',
  ];
}
