import type { SkillDefinition } from '../skills/types.js';
import type { PlayerState } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { runOrderedTimingHooks, type TimingSkillCandidate } from './timingResolver.js';

/**
 * 异步链式执行单个玩家的某类技能钩子。
 * 若传入 timingLabel 与 filter，则当同一时机存在 2 个及以上匹配技能时自动询问玩家先发动哪个。
 */
export function runSkillHookChain(
  engine: GameEngine,
  player: PlayerState,
  invoke: (skill: SkillDefinition, next: () => void) => void,
  onComplete: () => void,
  timingOptions?: {
    timingLabel: string;
    match: (skill: SkillDefinition) => boolean;
  },
): void {
  const skills = engine.getEnabledSkills(player);

  if (timingOptions) {
    const candidates: TimingSkillCandidate[] = skills
      .filter(timingOptions.match)
      .map((skill) => ({
        skill,
        run: (done) => invoke(skill, done),
      }));
    runOrderedTimingHooks(engine, player, timingOptions.timingLabel, candidates, onComplete);
    return;
  }

  let idx = 0;
  const step = () => {
    if (engine.phase === 'game_over' || idx >= skills.length) {
      onComplete();
      return;
    }
    const skill = skills[idx++];
    invoke(skill, step);
  };

  step();
}

/**
 * 按顺时针座位顺序遍历存活角色，执行各自技能的异步钩子。
 */
export function runClockwiseSkillChain(
  engine: GameEngine,
  startSeat: number,
  invoke: (owner: PlayerState, skill: SkillDefinition, next: () => void) => void,
  onComplete: () => void,
): void {
  const seats = engine.getClockwiseAliveSeats(startSeat);
  let seatIdx = 0;

  const nextSeat = () => {
    if (engine.phase === 'game_over' || seatIdx >= seats.length) {
      onComplete();
      return;
    }
    const owner = engine.getPlayer(seats[seatIdx++]);
    if (!owner.alive) {
      nextSeat();
      return;
    }
    runSkillHookChain(
      engine,
      owner,
      (skill, nextSkill) => invoke(owner, skill, nextSkill),
      nextSeat,
    );
  };

  nextSeat();
}
