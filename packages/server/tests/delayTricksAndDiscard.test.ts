import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

function pickHero(code: string, edition: 'std' | 'limit' = 'std') {
  return heroRepo.getByCode(code).find((h) => h.edition === edition)!;
}

function makeEngine(h0: string, h1: string, customDrawOrder?: ReturnType<typeof createCardFromSpec>[]) {
  return new GameEngine({
    roomId: 'DELAY',
    mode: new Duel1v1Mode(),
    initialCards: customDrawOrder,
    rng: () => 0.9999, // 让 Fisher-Yates 洗牌保持原序（末尾先被 pop）
    seats: [
      { seatIndex: 0, name: '甲', isAI: false, hero: pickHero(h0) },
      { seatIndex: 1, name: '乙', isAI: false, hero: pickHero(h1) },
    ],
  });
}

describe('延时锦囊、判定区与弃牌阶段规则', () => {
  it('乐不思蜀判定非红桃跳过出牌并触发弃牌上限；陆逊谦逊免疫乐不思蜀', () => {
    const eLuxun = makeEngine('sunquan', 'luxun');
    const lebuLuxun = createCardFromSpec('dl1', 'lebusishu', 'heart', 6);
    eLuxun.getPlayer(0).hand = [lebuLuxun];
    expect(eLuxun.handleAction(0, { type: 'PLAY_CARD', cardId: lebuLuxun.id, targetSeat: 1 }).ok).toBe(false);

    const engine = makeEngine('sunquan', 'caocao');
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const lebu = createCardFromSpec('dl2', 'lebusishu', 'club', 6);
    const nonHeartJudge = createCardFromSpec('dl_j1', 'strike', 'spade', 8);
    p0.hand = [lebu];
    p1.hp = 2;
    p1.hand = [
      createCardFromSpec('dl_h1', 'dodge', 'heart', 2),
      createCardFromSpec('dl_h2', 'dodge', 'diamond', 2),
    ];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: lebu.id, targetSeat: 1 }).ok).toBe(true);
    expect(p1.judgeArea).toHaveLength(1);

    // 把非红桃牌放到牌堆顶供乐不思蜀判定
    (engine.deck as unknown as { drawPile: ReturnType<typeof createCardFromSpec>[] }).drawPile.push(nonHeartJudge);
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);

    // 乙判定乐不思蜀生效：摸 2 牌变 4 牌 -> 跳过出牌 -> 体力 2 强制要求弃 2 牌！
    expect(engine.currentSeat).toBe(1);
    expect(engine.phase).toBe('discard');
    expect(engine.pendingRequest?.type).toBe('discard_cards');
    expect(engine.pendingRequest?.minCount).toBe(2);
    expect(engine.pendingRequest?.canCancel).toBe(false);

    const dropIds = p1.hand.slice(0, 2).map((c) => c.id);
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: dropIds }).ok,
    ).toBe(true);
    expect(p1.hand).toHaveLength(2);
    expect(engine.currentSeat).toBe(0);
  });

  it('兵粮寸断判定非梅花跳过摸牌；过河拆桥可拆判定区牌', () => {
    const engine = makeEngine('sunquan', 'caocao');
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const bingliang = createCardFromSpec('dl3', 'bingliang', 'spade', 10);
    const nonClub = createCardFromSpec('dl_j2', 'dodge', 'heart', 5);
    p0.hand = [bingliang];
    p1.hand = [createCardFromSpec('dl_h3', 'strike', 'spade', 9)];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: bingliang.id, targetSeat: 1 }).ok).toBe(true);
    (engine.deck as unknown as { drawPile: ReturnType<typeof createCardFromSpec>[] }).drawPile.push(nonClub);
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);

    expect(engine.currentSeat).toBe(1);
    expect(engine.phase).toBe('play');
    expect(p1.hand).toHaveLength(1); // 跳过摸牌，手牌仍为 1

    // 验证过河拆桥可拆对手判定区
    const lebuOnP0 = createCardFromSpec('dl4', 'lebusishu', 'spade', 6);
    const guohe = createCardFromSpec('dl5', 'guohe', 'spade', 3);
    p0.hand = [];
    p0.judgeArea = [lebuOnP0];
    p1.hand = [guohe];
    expect(engine.handleAction(1, { type: 'PLAY_CARD', cardId: guohe.id, targetSeat: 0 }).ok).toBe(true);
    expect(engine.pendingRequest?.targetCardOptions?.[0]?.zone).toBe('judge');
    expect(
      engine.handleAction(1, {
        type: 'RESPOND',
        requestId: engine.pendingRequest!.id,
        targetZone: 'judge',
        targetHandIndex: 0,
      }).ok,
    ).toBe(true);
    expect(p0.judgeArea).toHaveLength(0);
  });

  it('闪电未劈中顺时针传递给下家，判定黑桃 2~9 造成 3 点雷电伤害', () => {
    const engine = makeEngine('sunquan', 'luxun');
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const shandian = createCardFromSpec('dl6', 'shandian', 'spade', 1);
    p0.hand = [shandian];
    p1.hand = [];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: shandian.id }).ok).toBe(true);
    expect(p0.judgeArea).toHaveLength(1);
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);

    // 轮到 1 号位结束，回到 0 号位判定闪电：放一张红桃（未中）-> 顺时针移给 1 号位
    const pile = (engine.deck as unknown as { drawPile: ReturnType<typeof createCardFromSpec>[] }).drawPile;
    pile.push(createCardFromSpec('dl_j3', 'peach', 'heart', 4));
    expect(engine.handleAction(1, { type: 'END_PLAY_PHASE' }).ok).toBe(true);
    expect(p0.judgeArea).toHaveLength(0);
    expect(p1.judgeArea.some((c) => c.id === shandian.id)).toBe(true);

    // 0 号位结束，1 号位判定黑桃 5 -> 劈中造成 3 点雷电伤害（陆逊 3 血无桃直接阵亡）
    pile.push(createCardFromSpec('dl_j4', 'strike', 'spade', 5));
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);
    expect(p1.alive).toBe(false);
    expect(engine.phase).toBe('game_over');
    expect(engine.winnerSeats).toEqual([0]);
  });
});
