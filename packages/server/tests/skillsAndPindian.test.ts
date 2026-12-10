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
  return new GameEngine({
    roomId: 'SKILL',
    mode: new Duel1v1Mode(),
    seats: [
      { seatIndex: 0, name: '甲', isAI: false, hero: pickHero(h0[0], h0[1]) },
      { seatIndex: 1, name: '乙', isAI: false, hero: pickHero(h1[0], h1[1]) },
    ],
  });
}

describe('版本化技能（标/界）与判定/拼点机制', () => {
  it('界孙权【制衡】弃光手牌额外多摸 1 张，标孙权不额外多摸', () => {
    const eJx = makeEngine(['sunquan', 'limit'], ['luxun']);
    const pJx = eJx.getPlayer(0);
    pJx.hand = [
      createCardFromSpec('t801', 'strike', 'spade', 5),
      createCardFromSpec('t802', 'dodge', 'heart', 6),
    ];
    expect(
      eJx.handleAction(0, {
        type: 'USE_ACTIVE_SKILL',
        skillId: 'jx_zhiheng',
        handCardIds: pJx.hand.map((c) => c.id),
        equipSlots: [],
      }).ok,
    ).toBe(true);
    expect(pJx.hand).toHaveLength(3);

    const eStd = makeEngine(['sunquan'], ['luxun']);
    const pStd = eStd.getPlayer(0);
    pStd.hand = [
      createCardFromSpec('t803', 'strike', 'spade', 5),
      createCardFromSpec('t804', 'dodge', 'heart', 6),
    ];
    expect(
      eStd.handleAction(0, {
        type: 'USE_ACTIVE_SKILL',
        skillId: 'std_zhiheng',
        handCardIds: pStd.hand.map((c) => c.id),
        equipSlots: [],
      }).ok,
    ).toBe(true);
    expect(pStd.hand).toHaveLength(2);
  });

  it('吕布【无双】需两张闪抵消；界黄盖【苦肉+诈降】摸 3 牌且红杀不可闪', () => {
    const eLvbu = makeEngine(['lvbu'], ['sunquan']);
    const s = createCardFromSpec('t811', 'strike', 'heart', 10);
    const d1 = createCardFromSpec('t812', 'dodge', 'diamond', 2);
    const d2 = createCardFromSpec('t813', 'dodge', 'heart', 3);
    eLvbu.getPlayer(0).hand = [s];
    eLvbu.getPlayer(1).hand = [d1, d2];

    eLvbu.handleAction(0, { type: 'PLAY_CARD', cardId: s.id, targetSeat: 1 });
    expect(eLvbu.pendingRequest?.type).toBe('ask_dodge');
    eLvbu.handleAction(1, { type: 'RESPOND', requestId: eLvbu.pendingRequest!.id, handCardIds: [d1.id] });
    expect(eLvbu.pendingRequest?.type).toBe('ask_dodge');
    eLvbu.handleAction(1, { type: 'RESPOND', requestId: eLvbu.pendingRequest!.id, handCardIds: [d2.id] });
    expect(eLvbu.pendingRequest).toBeNull();
    expect(eLvbu.getPlayer(1).hp).toBe(4);

    const eHg = makeEngine(['huanggai', 'limit'], ['sunquan']);
    const cost = createCardFromSpec('t814', 'dodge', 'club', 2);
    const redStrike = createCardFromSpec('t815', 'strike', 'heart', 11);
    eHg.getPlayer(0).hand = [cost, redStrike];
    eHg.getPlayer(1).hand = [createCardFromSpec('t816', 'dodge', 'heart', 4)];
    eHg.handleAction(0, {
      type: 'USE_ACTIVE_SKILL',
      skillId: 'jx_kurou',
      handCardIds: [cost.id],
      equipSlots: [],
    });
    expect(eHg.getPlayer(0).hp).toBe(3);
    expect(eHg.getPlayer(0).hand).toHaveLength(4);
    eHg.handleAction(0, { type: 'PLAY_CARD', cardId: redStrike.id, targetSeat: 1 });
    expect(eHg.pendingRequest).toBeNull();
    expect(eHg.getPlayer(1).hp).toBe(3);
  });

  it('拼点服务按数值点数比较，平局发起方负', () => {
    const engine = makeEngine(['sunquan'], ['caocao']);
    const kCard = createCardFromSpec('t821', 'strike', 'spade', 13);
    const qCard = createCardFromSpec('t822', 'dodge', 'heart', 12);
    const kCard2 = createCardFromSpec('t823', 'strike', 'heart', 13);
    engine.getPlayer(0).hand = [kCard, qCard];
    engine.getPlayer(1).hand = [kCard2];

    let wonResult: boolean | null = null;
    engine.runPindian(0, 1, (res) => {
      wonResult = res?.initiatorWon ?? null;
    });
    engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: [kCard.id] });
    engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: [kCard2.id] });
    expect(wonResult).toBe(false);
  });
});
