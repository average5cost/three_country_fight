import { describe, expect, it } from 'vitest';
import { decideBotAction } from '../src/engine/ai/botController.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import type { GameModeStrategy } from '../src/engine/modes/base.js';
import { Identity5Mode } from '../src/engine/modes/identity.js';
import { Mode2v2Strategy } from '../src/engine/modes/mode2v2.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();
const heroes = heroRepo.getAll({ enabledOnly: true });

function runAiStressMatches(mode: GameModeStrategy, matchCount: number): void {
  const n = mode.metadata.playerCount;
  for (let i = 0; i < matchCount; i++) {
    const seats = Array.from({ length: n }, (_, s) => ({
      seatIndex: s,
      name: `AI_${s + 1}`,
      isAI: true,
      hero: heroes[(i * 3 + s * 5) % heroes.length],
    }));
    const engine = new GameEngine({
      roomId: `MULTI_${mode.metadata.id}_${i}`,
      mode,
      seats,
    });

    let steps = 0;
    while (engine.phase !== 'game_over' && steps < 4000) {
      const actingSeat = engine.pendingRequest
        ? engine.pendingRequest.targetSeat
        : engine.currentSeat;
      const action = decideBotAction(engine, actingSeat);
      expect(action).not.toBeNull();
      const res = engine.handleAction(actingSeat, action!);
      expect(res.ok).toBe(true);
      steps++;
    }

    expect(engine.phase).toBe('game_over');
    expect(engine.winnerSeats.length).toBeGreaterThanOrEqual(1);
    const allCardIds = engine.debugGetAllCardIds();
    expect(allCardIds).toHaveLength(108);
    expect(new Set(allCardIds).size).toBe(108);
  }
}

describe('2v2 与 5人身份场全自动多人 AI 压测', () => {
  it('连续运行 20 局 2v2 全自动 AI 对局，无死锁且 108 张牌严格守恒', () => {
    runAiStressMatches(new Mode2v2Strategy(), 20);
  });

  it('连续运行 20 局 5人身份场全自动 AI 对局，无死锁且 108 张牌严格守恒', () => {
    runAiStressMatches(new Identity5Mode(), 20);
  });
});
