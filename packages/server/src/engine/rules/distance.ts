import type { PlayerState } from '../core/types.js';

/**
 * 通用 N 人环形座位距离与攻击范围计算模块。
 * v0.1 的 1v1 只是 alivePlayers.length === 2 的特例；
 * 后续接入 2v2 / 5人身份 / 8人身份场以及 +1/-1 马、马术、武器射程时直接生效。
 */
export function calculateSeatDistance(
  players: PlayerState[],
  fromSeat: number,
  toSeat: number,
  getDistanceMod: (from: PlayerState, to: PlayerState) => number,
): number {
  if (fromSeat === toSeat) return 0;

  const alive = players.filter((p) => p.alive);
  const fromIdx = alive.findIndex((p) => p.seatIndex === fromSeat);
  const toIdx = alive.findIndex((p) => p.seatIndex === toSeat);
  if (fromIdx === -1 || toIdx === -1) return 99;

  const n = alive.length;
  const clockwise = (toIdx - fromIdx + n) % n;
  const counterClockwise = (fromIdx - toIdx + n) % n;
  const baseDistance = Math.min(clockwise, counterClockwise);

  const fromPlayer = alive[fromIdx];
  const toPlayer = alive[toIdx];

  let mod = getDistanceMod(fromPlayer, toPlayer);
  if (fromPlayer.equip.horseMinus) mod -= 1;
  if (toPlayer.equip.horsePlus) mod += 1;

  return Math.max(1, baseDistance + mod);
}

export function getAttackRange(player: PlayerState): number {
  if (player.equip.weapon && player.equip.weapon.attackRange) {
    return player.equip.weapon.attackRange;
  }
  return 1;
}
