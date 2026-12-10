import { describe, expect, it } from 'vitest';
import { decideBotAction } from '../src/engine/ai/botController.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

describe('50 局全自动人机对决压测与视角脱敏校验', () => {
  const heroRepo = new StaticHeroRepository();
  const heroes = heroRepo.getAll({ enabledOnly: true });

  it('连续运行 50 局随机武将 AI 对决，均正常完局、无死锁且 108 张牌严格守恒', () => {
    const mode = new Duel1v1Mode();

    for (let i = 0; i < 50; i++) {
      const h0 = heroes[i % heroes.length];
      const h1 = heroes[(i * 7 + 5) % heroes.length];
      const engine = new GameEngine({
        roomId: `STRESS_${i}`,
        mode,
        seats: [
          { seatIndex: 0, name: 'AI甲', isAI: true, hero: h0 },
          { seatIndex: 1, name: 'AI乙', isAI: true, hero: h1 },
        ],
      });

      // 验证视角脱敏：0 号位看不到 1 号位的手牌实体
      const view0 = engine.getViewForSeat(0);
      expect(view0.players[1].hand).toHaveLength(0);
      expect(view0.players[1].handCount).toBeGreaterThanOrEqual(0);

      let steps = 0;
      while (engine.phase !== 'game_over' && steps < 2500) {
        const seat = engine.pendingRequest
          ? engine.pendingRequest.targetSeat
          : engine.currentSeat;
        const action = decideBotAction(engine, seat);
        expect(action).not.toBeNull();
        const res = engine.handleAction(seat, action!);
        expect(res.ok).toBe(true);
        steps++;
      }

      expect(engine.phase).toBe('game_over');
      expect(engine.winnerSeats).toHaveLength(1);

      const allCardIds = engine.debugGetAllCardIds();
      expect(allCardIds).toHaveLength(108);
      expect(new Set(allCardIds).size).toBe(108);
    }
  });
});
