import type { SkillDefinition } from '../skills/types.js';
import type { PlayerState } from './types.js';
import type { GameEngine } from './gameEngine.js';

export interface TimingSkillCandidate {
  skill: SkillDefinition;
  run: (done: () => void) => void;
}

/**
 * 同一时机多技能触发顺序仲裁器（为后续「组合技 1-3 个技能」预留并实装）：
 * - 0 个可触发技能：直接继续流程
 * - 1 个可触发技能：直接进入该技能结算（常规单将无多余弹窗）
 * - 2 个及以上可触发技能（如同时拥有【激昂】与【铁骑】或【奸雄】与【反馈】）：
 *   自动弹出 choose_option 询问玩家优先发动哪一个，依次结算完毕。
 */
export function runOrderedTimingHooks(
  engine: GameEngine,
  player: PlayerState,
  timingLabel: string,
  candidates: TimingSkillCandidate[],
  onComplete: () => void,
): void {
  const remaining = [...candidates];

  const runNext = () => {
    if (engine.phase === 'game_over' || !player.alive || remaining.length === 0) {
      onComplete();
      return;
    }

    if (remaining.length === 1) {
      const only = remaining.shift()!;
      only.run(onComplete);
      return;
    }

    engine.setPending({
      type: 'choose_option',
      targetSeat: player.seatIndex,
      prompt: `${timingLabel}有多个技能同时满足触发时机，请选择优先结算的技能：`,
      canCancel: false,
      skillName: '技能发动顺序',
      options: remaining.map((item) => ({
        id: item.skill.meta.id,
        label: `先发动【${item.skill.meta.name}】`,
        desc: item.skill.meta.desc,
      })),
      resolve: (res) => {
        const chosenIdx = remaining.findIndex((item) => item.skill.meta.id === res.optionId);
        const idx = chosenIdx !== -1 ? chosenIdx : 0;
        const [picked] = remaining.splice(idx, 1);
        picked.run(runNext);
      },
    });
  };

  runNext();
}
