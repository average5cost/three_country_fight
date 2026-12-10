import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

function pickHero(code: string) {
  return heroRepo.getByCode(code).find((h) => h.edition === 'std')!;
}

describe('【无懈可击】询问、连环反制与当前生效牌展示', () => {
  it('打出【无中生有】先询问【无懈可击】，被无懈抵消后再被反无懈生效', () => {
    const engine = new GameEngine({
      roomId: 'WX1',
      mode: new Duel1v1Mode(),
      seats: [
        { seatIndex: 0, name: '甲', isAI: false, hero: pickHero('sunquan') },
        { seatIndex: 1, name: '乙', isAI: false, hero: pickHero('caocao') },
      ],
    });
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const wuzhong = createCardFromSpec('wx_wz', 'wuzhong', 'heart', 7);
    const wx0 = createCardFromSpec('wx_0', 'wuxie', 'spade', 11);
    const wx1 = createCardFromSpec('wx_1', 'wuxie', 'club', 12);
    p0.hand = [wuzhong, wx0];
    p1.hand = [wx1];

    // 1. 甲出无中生有 -> 甲先被询问无懈（甲放弃），随后询问乙
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: wuzhong.id }).ok).toBe(true);
    expect(engine.tableCards).toHaveLength(1);
    expect(engine.tableCards[0].asCardKey).toBe('wuzhong');
    expect(engine.pendingRequest?.type).toBe('ask_wuxie');
    expect(engine.pendingRequest?.targetSeat).toBe(0);
    expect(engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, cancel: true }).ok).toBe(true);

    // 2. 乙打出无懈可击抵消无中生有 -> 随后反问甲是否反无懈
    expect(engine.pendingRequest?.type).toBe('ask_wuxie');
    expect(engine.pendingRequest?.targetSeat).toBe(1);
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: [wx1.id] }).ok,
    ).toBe(true);
    expect(engine.tableCards).toHaveLength(2);

    // 3. 甲打出无懈可击反制 -> 无人再持有无懈 -> 无中生有恢复生效，甲摸 2 张牌
    expect(engine.pendingRequest?.type).toBe('ask_wuxie');
    expect(engine.pendingRequest?.targetSeat).toBe(0);
    expect(
      engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: [wx0.id] }).ok,
    ).toBe(true);
    expect(engine.pendingRequest).toBeNull();
    expect(p0.hand).toHaveLength(2);
  });

  it('【无懈可击】抵消【乐不思蜀】时跳过判定直接进入摸牌与出牌', () => {
    const engine = new GameEngine({
      roomId: 'WX2',
      mode: new Duel1v1Mode(),
      seats: [
        { seatIndex: 0, name: '甲', isAI: false, hero: pickHero('sunquan') },
        { seatIndex: 1, name: '乙', isAI: false, hero: pickHero('caocao') },
      ],
    });
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const lebu = createCardFromSpec('wx_lb', 'lebusishu', 'club', 6);
    const wx1 = createCardFromSpec('wx_2', 'wuxie', 'diamond', 12);
    p0.hand = [lebu];
    p1.hand = [wx1];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: lebu.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);

    // 轮到乙判定阶段：先询问乙是否对乐不思蜀出无懈可击
    expect(engine.currentSeat).toBe(1);
    expect(engine.pendingRequest?.type).toBe('ask_wuxie');
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: [wx1.id] }).ok,
    ).toBe(true);
    // 乐不思蜀被无懈抵消，直接跳过判定进入出牌阶段并正常摸了 2 牌
    expect(engine.phase).toBe('play');
    expect(p1.hand).toHaveLength(2);
    expect(p1.judgeArea).toHaveLength(0);
  });
});
