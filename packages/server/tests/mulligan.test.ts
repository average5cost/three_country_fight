import { describe, expect, it } from 'vitest';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Identity5Mode } from '../src/engine/modes/identity.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

function pickHero(code: string) {
  return heroRepo.getByCode(code).find((h) => h.edition === 'std')!;
}

describe('开局 2 次主动换牌（手气卡）与武将称呼校验', () => {
  it('启用 enableMulligan 后进入换牌阶段，可换 2 次初始手牌，第 3 次拒绝，确认后开打且 108 张牌守恒', () => {
    const engine = new GameEngine({
      roomId: 'MUL1',
      mode: new Identity5Mode(),
      enableMulligan: true,
      seats: [
        { seatIndex: 0, name: '玩家1', isAI: false, hero: pickHero('zhangfei') },
        { seatIndex: 1, name: '人机 2 号', isAI: true, hero: pickHero('sunquan') },
        { seatIndex: 2, name: '人机 3 号', isAI: true, hero: pickHero('caocao') },
        { seatIndex: 3, name: '人机 4 号', isAI: true, hero: pickHero('guanyu') },
        { seatIndex: 4, name: '人机 5 号', isAI: true, hero: pickHero('zhaoyun') },
      ],
    });

    // 全链路统一称呼武将名
    expect(engine.getPlayer(0).name).toBe('张飞');
    expect(engine.getPlayer(3).name).toBe('关羽');

    expect(engine.phase).toBe('mulligan');
    expect(engine.getViewForSeat(0).mulligan?.remainingSwaps).toBe(2);
    expect(engine.getPlayer(0).hand).toHaveLength(4);

    // 第 1 次换牌
    expect(engine.handleAction(0, { type: 'MULLIGAN_SWAP' }).ok).toBe(true);
    expect(engine.getPlayer(0).hand).toHaveLength(4);
    expect(engine.getViewForSeat(0).mulligan?.remainingSwaps).toBe(1);

    // 第 2 次换牌
    expect(engine.handleAction(0, { type: 'MULLIGAN_SWAP' }).ok).toBe(true);
    expect(engine.getPlayer(0).hand).toHaveLength(4);
    expect(engine.getViewForSeat(0).mulligan?.remainingSwaps).toBe(0);

    // 第 3 次应被拒绝
    expect(engine.handleAction(0, { type: 'MULLIGAN_SWAP' }).ok).toBe(false);

    // 确认保留手牌 -> 自动开始第 1 回合（主公回合）
    expect(engine.handleAction(0, { type: 'MULLIGAN_CONFIRM' }).ok).toBe(true);
    expect(engine.phase).not.toBe('mulligan');
    expect(engine.turnNumber).toBe(1);
    expect(engine.getPlayer(engine.currentSeat).role).toBe('lord');

    // 108 张牌严格守恒
    const allIds = engine.debugGetAllCardIds();
    expect(allIds).toHaveLength(108);
    expect(new Set(allIds).size).toBe(108);
  });
});
