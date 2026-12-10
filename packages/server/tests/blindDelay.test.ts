import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

function pickHero(code: string) {
  return heroRepo.getByCode(code).find((h) => h.edition === 'std')!;
}

describe('防时间泄密（盲等缓冲）与无懈视角脱敏', () => {
  it('无人持无懈时锦囊不立即生效，进入 blind_wait 且客户端无法手动跳过；无闪杀同理', () => {
    const engine = new GameEngine({
      roomId: 'BLIND1',
      mode: new Duel1v1Mode(),
      enableBlindDelay: true,
      seats: [
        { seatIndex: 0, name: '玩家1', isAI: false, hero: pickHero('sunquan') },
        { seatIndex: 1, name: '人机', isAI: true, hero: pickHero('caocao') },
      ],
    });
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const wz = createCardFromSpec('bd_wz', 'wuzhong', 'heart', 7);
    const st = createCardFromSpec('bd_st', 'strike', 'spade', 9);
    p0.hand = [wz, st];
    p1.hand = [];

    // 1. 打出无中生有 -> 无人持有无懈，但不立即摸牌，进入 blind_wait
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: wz.id }).ok).toBe(true);
    expect(engine.pendingRequest?.type).toBe('blind_wait');
    expect(engine.getViewForSeat(0).pending?.prompt).toBe('请等待【无懈可击】响应...');
    expect(p0.hand).toHaveLength(1); // 尚未生效

    // 客户端尝试非法跳过应被拒绝
    expect(
      engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, cancel: true }).ok,
    ).toBe(false);

    // 服务端定时器推进 blind_wait 后才正式摸 2 牌
    expect(engine.resolveBlindWait(engine.pendingRequest!.id)).toBe(true);
    expect(engine.pendingRequest).toBeNull();
    expect(p0.hand).toHaveLength(3);

    // 2. 打出杀且目标无闪 -> 不立即扣血，进入 blind_wait
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: st.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.pendingRequest?.type).toBe('blind_wait');
    expect(engine.getViewForSeat(0).pending?.prompt).toBe('等待 曹操 响应【闪】...');
    expect(p1.hp).toBe(4); // 尚未扣血

    expect(engine.resolveBlindWait(engine.pendingRequest!.id)).toBe(true);
    expect(p1.hp).toBe(3); // 缓冲结束后正式结算伤害
  });

  it('他人持有无懈可击时，出牌方视角不暴露持有者座位且提示文案与盲等完全一致', () => {
    const engine = new GameEngine({
      roomId: 'BLIND2',
      mode: new Duel1v1Mode(),
      enableBlindDelay: true,
      seats: [
        { seatIndex: 0, name: '玩家1', isAI: false, hero: pickHero('sunquan') },
        { seatIndex: 1, name: '人机', isAI: true, hero: pickHero('caocao') },
      ],
    });
    const wz = createCardFromSpec('bd_wz2', 'wuzhong', 'heart', 8);
    const wx = createCardFromSpec('bd_wx', 'wuxie', 'spade', 11);
    engine.getPlayer(0).hand = [wz];
    engine.getPlayer(1).hand = [wx];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: wz.id }).ok).toBe(true);
    const view0 = engine.getViewForSeat(0);
    expect(view0.pending?.type).toBe('ask_wuxie');
    expect(view0.pending?.targetSeat).toBe(-1);
    expect(view0.pending?.prompt).toBe('请等待【无懈可击】响应...');
  });
});
