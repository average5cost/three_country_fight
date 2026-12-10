import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { SkillRegistry } from '../src/engine/skills/registry.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

describe('同时机多技能触发顺序仲裁（为组合技预留）', () => {
  it('出红杀同时满足【铁骑】与【激昂】时询问先发动哪个，黑杀仅触发【铁骑】', () => {
    const registry = new SkillRegistry();
    const order: string[] = [];
    registry.register({
      meta: {
        id: 'mock_jiang',
        name: '激昂',
        category: 'normal',
        desc: '当你使用红色【杀】指定目标后，你可以摸一张牌。',
      },
      hooks: {
        canTriggerStrikeTargeted: (_engine, _attacker, _target, ctx) =>
          ctx.cardUse?.effectiveColor === 'red',
        onStrikeTargeted(engine, attacker, _target, _ctx, next) {
          order.push('mock_jiang');
          engine.drawCards(attacker.seatIndex, 1);
          next();
        },
      },
    });

    const machao = heroRepo.getByCode('machao').find((h) => h.edition === 'std')!;
    const sunquan = heroRepo.getByCode('sunquan').find((h) => h.edition === 'std')!;
    const engine = new GameEngine({
      roomId: 'COMBO',
      mode: new Duel1v1Mode(),
      skillRegistry: registry,
      seats: [
        { seatIndex: 0, name: '组合将', isAI: false, hero: machao },
        { seatIndex: 1, name: '对手', isAI: false, hero: sunquan },
      ],
    });
    const p0 = engine.getPlayer(0);
    p0.activeSkills.push({ id: 'mock_jiang', source: 'acquired', disabledUntilEndOfTurn: false });

    const redStrike = createCardFromSpec('cb1', 'strike', 'heart', 10);
    const blackStrike = createCardFromSpec('cb2', 'strike', 'spade', 8);
    p0.hand = [redStrike, blackStrike];
    engine.getPlayer(1).hand = [];

    // 1. 红杀：同时满足【铁骑】与【激昂】，弹出顺序选择框！
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: redStrike.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.pendingRequest?.type).toBe('choose_option');
    expect(engine.pendingRequest?.options?.map((o) => o.id)).toEqual(['std_tieqi', 'mock_jiang']);

    // 选择先发动【激昂】
    expect(
      engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, optionId: 'mock_jiang' }).ok,
    ).toBe(true);
    expect(order).toEqual(['mock_jiang']);
    // 紧接着自动进入剩下的【铁骑】确认弹窗
    expect(engine.pendingRequest?.type).toBe('confirm_skill');
    expect(engine.pendingRequest?.skillId).toBe('std_tieqi');
    expect(
      engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, accepted: false, cancel: true }).ok,
    ).toBe(true);

    // 2. 黑杀：不满足【激昂】，直接只触发【铁骑】（不弹多技能顺序框）
    p0.turnFlags.strikesUsed = 0;
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: blackStrike.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.pendingRequest?.type).toBe('confirm_skill');
    expect(engine.pendingRequest?.skillId).toBe('std_tieqi');
  });
});
