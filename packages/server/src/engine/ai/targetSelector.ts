import type { GameEngine } from '../core/gameEngine.js';

/**
 * 多人模式（1v1 / 2v2 / 5人身份场）AI 目标筛选与濒死救援策略。
 */
export function pickHostileTarget(
  engine: GameEngine,
  botSeat: number,
  validTargets: number[],
): number | undefined {
  const bot = engine.getPlayer(botSeat);
  const hostiles = validTargets.filter((seat) => {
    const target = engine.getPlayer(seat);
    return target.alive && !engine.mode.areAllies(bot, target);
  });
  if (hostiles.length === 0) return undefined;

  const hasAliveRebels = engine.players.some((p) => p.alive && p.role === 'rebel');

  const scoreTarget = (seat: number): number => {
    const t = engine.getPlayer(seat);
    let score = (10 - t.hp) * 10 + (10 - Math.min(10, t.hand.length));

    if (bot.role === 'rebel' && t.role === 'lord') {
      score += 40;
    } else if (bot.role === 'renegade') {
      if (hasAliveRebels && t.role === 'lord') {
        score -= 50; // 控场：反贼尚存时不急着打死主公
      } else if (t.role === 'rebel') {
        score += 25;
      }
    } else if ((bot.role === 'lord' || bot.role === 'loyalist') && t.role === 'rebel') {
      score += 20;
    }
    return score;
  };

  return [...hostiles].sort((a, b) => scoreTarget(b) - scoreTarget(a))[0];
}

export function shouldBotSaveDying(
  engine: GameEngine,
  botSeat: number,
  dyingSeat: number,
): boolean {
  if (botSeat === dyingSeat) return true;
  const bot = engine.getPlayer(botSeat);
  const dying = engine.getPlayer(dyingSeat);
  if (!dying) return false;

  if (engine.mode.areAllies(bot, dying)) return true;

  // 内奸控场：反贼仍存活时救主公，避免反贼直接胜利
  if (bot.role === 'renegade' && dying.role === 'lord') {
    return engine.players.some((p) => p.alive && p.role === 'rebel');
  }

  return false;
}
