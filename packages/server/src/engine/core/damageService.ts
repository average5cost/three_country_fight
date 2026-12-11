import type { Card, CardKey, DamageNature } from '@sgs/shared';
import type { DamageEvent } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { resolveDyingIfNeeded } from './dyingService.js';
import { runClockwiseSkillChain, runSkillHookChain } from './hookRunner.js';

/**
 * 伤害结算流水线（与体力流失严格分离）：
 * 扣减体力 -> 濒死求桃 -> 若存活则触发受伤后技能钩子（奸雄/反馈/刚烈/遗计）。
 */
export function executeApplyDamage(
  engine: GameEngine,
  targetSeat: number,
  sourceSeat: number | null,
  amount: number,
  sourceCards: Card[],
  nature: DamageNature,
  viaCardKey: CardKey | undefined,
  onComplete: () => void,
): void {
  const target = engine.getPlayer(targetSeat);
  if (!target.alive || amount <= 0 || engine.phase === 'game_over') {
    onComplete();
    return;
  }

  // 陆绩【怀橘】（锁定技）：有「橘」标记的角色受到伤害时，防止此伤害并移去 1 枚「橘」
  if ((target.marks['ju'] ?? 0) > 0) {
    target.marks['ju'] -= 1;
    engine.addLog(
      'skill',
      `${target.name}触发锁定技【怀橘】，移去 1 枚「橘」标记（剩余 ${target.marks['ju']}）防止了本次伤害！`,
    );
    onComplete();
    return;
  }

  // 张春华【绝情】（锁定技）：你即将造成的伤害视为失去体力
  if (
    sourceSeat !== null &&
    engine.getEnabledSkills(engine.getPlayer(sourceSeat)).some((s) => s.meta.id === 'yj_jueqing')
  ) {
    engine.addLog('skill', `${engine.getPlayer(sourceSeat).name}触发锁定技【绝情】，本次伤害改为体力流失！`);
    executeLoseHp(engine, targetSeat, amount, onComplete);
    return;
  }

  target.hp -= amount;
  engine.recordDamageFeedback(targetSeat, amount, nature, false);
  const sourceName = sourceSeat !== null ? engine.getPlayer(sourceSeat).name : '无来源';
  engine.addLog(
    'damage',
    `${target.name}受到来自${sourceName}的 ${amount} 点伤害（剩余体力 ${target.hp}/${target.maxHp}）。`,
  );

  const event: DamageEvent = {
    targetSeat,
    sourceSeat,
    amount,
    nature,
    sourceCards,
    viaCardKey,
  };

  resolveDyingIfNeeded(engine, target, sourceSeat, () => {
    const runGlobalDealt = () => {
      if (engine.phase === 'game_over' || sourceSeat === null) {
        onComplete();
        return;
      }
      runClockwiseSkillChain(
        engine,
        engine.currentSeat,
        (owner, skill, next) => {
          if (!skill.hooks?.onGlobalDamageDealt || !owner.alive) {
            next();
            return;
          }
          skill.hooks.onGlobalDamageDealt(engine, owner, event, next);
        },
        onComplete,
      );
    };

    const runSourceDealt = () => {
      if (engine.phase === 'game_over' || sourceSeat === null) {
        runGlobalDealt();
        return;
      }
      const source = engine.getPlayer(sourceSeat);
      if (!source || !source.alive) {
        runGlobalDealt();
        return;
      }
      runSkillHookChain(
        engine,
        source,
        (skill, next) => skill.hooks!.onDamageDealt!(engine, source, event, next),
        runGlobalDealt,
        { timingLabel: '造成伤害后', match: (s) => Boolean(s.hooks?.onDamageDealt) },
      );
    };

    if (engine.phase === 'game_over' || !target.alive) {
      runSourceDealt();
      return;
    }
    engine.checkShangshi(target);
    runSkillHookChain(
      engine,
      target,
      (skill, next) => skill.hooks!.onAfterDamage!(engine, target, event, next),
      runSourceDealt,
      { timingLabel: '受到伤害后', match: (s) => Boolean(s.hooks?.onAfterDamage) },
    );
  });
}

/**
 * 体力流失流水线（不触发受伤类技能，触发【诈降】等失去体力钩子）。
 */
export function executeLoseHp(
  engine: GameEngine,
  targetSeat: number,
  amount: number,
  onComplete: () => void,
): void {
  const target = engine.getPlayer(targetSeat);
  if (!target.alive || amount <= 0 || engine.phase === 'game_over') {
    onComplete();
    return;
  }

  target.hp -= amount;
  engine.recordDamageFeedback(targetSeat, amount, 'normal', true);
  engine.addLog(
    'damage',
    `${target.name}失去了 ${amount} 点体力（剩余体力 ${target.hp}/${target.maxHp}）。`,
  );

  resolveDyingIfNeeded(engine, target, null, () => {
    if (engine.phase === 'game_over' || !target.alive) {
      onComplete();
      return;
    }
    engine.checkShangshi(target);
    runSkillHookChain(
      engine,
      target,
      (skill, next) => skill.hooks!.onAfterLoseHp!(engine, target, amount, next),
      onComplete,
      { timingLabel: '失去体力后', match: (s) => Boolean(s.hooks?.onAfterLoseHp) },
    );
  });
}
