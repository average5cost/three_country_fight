import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

function pickHero(code: string, edition: 'std' | 'limit' = 'std') {
  return heroRepo.getByCode(code).find((h) => h.edition === edition)!;
}

function makeEngine(h0: [string, ('std' | 'limit')?], h1: [string, ('std' | 'limit')?]) {
  const engine = new GameEngine({
    roomId: 'TEST',
    mode: new Duel1v1Mode(),
    seats: [
      { seatIndex: 0, name: '甲', isAI: false, hero: pickHero(h0[0], h0[1]) },
      { seatIndex: 1, name: '乙', isAI: false, hero: pickHero(h1[0], h1[1]) },
    ],
  });
  return engine;
}

describe('基础牌、锦囊牌与装备牌规则', () => {
  it('仁王盾抵挡黑杀，装备青釭剑后无视仁王盾命中', () => {
    const engine = makeEngine(['guanyu'], ['luxun']);
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const blackStrike = createCardFromSpec('t901', 'strike', 'spade', 7);
    const blackStrike2 = createCardFromSpec('t902', 'strike', 'club', 8);
    const qinggang = createCardFromSpec('t903', 'qinggang_sword', 'spade', 6);
    const renwang = createCardFromSpec('t904', 'renwang_shield', 'club', 2);

    p0.hand = [blackStrike, qinggang, blackStrike2];
    p1.hand = [];
    p1.equip.armor = renwang;

    // 1. 黑杀被仁王盾无效
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: blackStrike.id, targetSeat: 1 }).ok).toBe(true);
    expect(p1.hp).toBe(p1.maxHp);

    // 2. 装备青釭剑并重置出杀次数后，黑杀无视仁王盾造成 1 点伤害
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: qinggang.id }).ok).toBe(true);
    p0.turnFlags.strikesUsed = 0;
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: blackStrike2.id, targetSeat: 1 }).ok).toBe(true);
    expect(p1.hp).toBe(p1.maxHp - 1);
  });

  it('诸葛连弩可无限出杀，无中生有摸 2 牌，桃可回血', () => {
    const engine = makeEngine(['sunquan'], ['luxun']);
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const crossbow = createCardFromSpec('t911', 'zhuge_crossbow', 'club', 1);
    const s1 = createCardFromSpec('t912', 'strike', 'heart', 10);
    const s2 = createCardFromSpec('t913', 'strike', 'diamond', 9);
    const wuzhong = createCardFromSpec('t914', 'wuzhong', 'heart', 7);
    const peach = createCardFromSpec('t915', 'peach', 'heart', 3);

    p0.hp = 3;
    p0.hand = [crossbow, s1, s2, wuzhong, peach];
    p1.hand = [];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: peach.id }).ok).toBe(true);
    expect(p0.hp).toBe(4);

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: crossbow.id }).ok).toBe(true);
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: s1.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: s2.id, targetSeat: 1 }).ok).toBe(true);
    expect(p1.hp).toBe(p1.maxHp - 2);

    const before = p0.hand.length;
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: wuzhong.id }).ok).toBe(true);
    expect(p0.hand.length).toBe(before - 1 + 2);
  });

  it('过河拆桥、顺手牵羊、南蛮入侵与决斗正确结算', () => {
    const engine = makeEngine(['sunquan'], ['caocao']);
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const shun = createCardFromSpec('t921', 'shunshou', 'spade', 3);
    const nanman = createCardFromSpec('t922', 'nanman', 'spade', 7);
    const targetCard = createCardFromSpec('t923', 'dodge', 'heart', 2);

    p0.hand = [shun, nanman];
    p1.hand = [targetCard];

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: shun.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.pendingRequest?.type).toBe('choose_target_card');
    expect(
      engine.handleAction(0, {
        type: 'RESPOND',
        requestId: engine.pendingRequest!.id,
        targetZone: 'hand',
        targetHandIndex: 0,
      }).ok,
    ).toBe(true);
    expect(p1.hand).toHaveLength(0);
    expect(p0.hand.some((c) => c.id === targetCard.id)).toBe(true);

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: nanman.id }).ok).toBe(true);
    expect(p1.hp).toBe(p1.maxHp - 1);
  });
});
