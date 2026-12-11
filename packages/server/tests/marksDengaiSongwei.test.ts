import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { startTurn } from '../src/engine/core/turnRunner.js';
import { Identity5Mode } from '../src/engine/modes/identity.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

describe('标记投影系统、邓艾（屯田/凿险/急袭）与曹丕【颂威】判定者交互', () => {
  it('邓艾回合外打闪触发【屯田】，黑色判定触发主公曹丕【颂威】由邓艾决定是否令曹丕摸牌；满3田觉醒获【急袭】', () => {
    const caopi = heroRepo.getById('LIN-WEI01')!;
    const dengai = heroRepo.getById('SHAN-WEI02')!;
    const luji = heroRepo.getById('YIN-WU01')!;
    const zhangfei = heroRepo.getById('SHU003')!;
    const engine = new GameEngine({
      roomId: 'DASW1',
      mode: new Identity5Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '曹丕', isAI: false, hero: caopi },
        { seatIndex: 1, name: '邓艾', isAI: false, hero: dengai },
        { seatIndex: 2, name: '陆绩', isAI: false, hero: luji },
        { seatIndex: 3, name: '张飞1', isAI: false, hero: zhangfei },
        { seatIndex: 4, name: '张飞2', isAI: false, hero: zhangfei },
      ],
    });
    engine.getPlayer(0).role = 'lord';
    engine.getPlayer(1).role = 'loyalist';
    engine.getPlayer(1).maxHp = 4;
    engine.getPlayer(1).hp = 4;
    engine.getPlayer(2).role = 'rebel';
    engine.getPlayer(3).role = 'rebel';
    engine.getPlayer(4).role = 'renegade';

    // 1. 验证陆绩标记投影：开局即带有 橘3
    expect(engine.getViewForSeat(0).players[2].marks['ju']).toBe(3);

    // 2. 曹丕（主公）回合出杀，邓艾（回合外）打闪 -> 触发屯田 -> 翻出黑桃判定牌 -> 询问判定者邓艾是否响应【颂威】！
    const strike = createCardFromSpec('da_s1', 'strike', 'heart', 5);
    const dodge = createCardFromSpec('da_d1', 'dodge', 'diamond', 4);
    const blackJudge = createCardFromSpec('da_j1', 'strike', 'spade', 9);
    const caopiBeforeHand = engine.getPlayer(0).hand.length;
    engine.getPlayer(0).hand.push(strike);
    engine.getPlayer(1).hand = [dodge];
    engine.deck.putToTop([blackJudge]);
    engine.phase = 'play';
    engine.currentSeat = 0;

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: strike.id, targetSeat: 1 }).ok).toBe(true);
    expect(engine.pendingRequest?.type).toBe('ask_dodge');
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, handCardIds: [dodge.id] }).ok,
    ).toBe(true);

    // 紧接着触发【屯田】询问
    expect(engine.pendingRequest?.skillId).toBe('shan_tuntian');
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, accepted: true }).ok,
    ).toBe(true);

    // 翻出黑桃判定牌 -> 询问判定者邓艾（targetSeat === 1）是否响应曹丕【颂威】！
    expect(engine.pendingRequest?.skillId).toBe('lin_songwei');
    expect(engine.pendingRequest?.targetSeat).toBe(1);
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, accepted: true }).ok,
    ).toBe(true);

    // 曹丕摸了 1 张牌，且黑桃判定牌进入邓艾的「田」标记与公开区！
    expect(engine.getPlayer(0).hand.length).toBe(caopiBeforeHand + 1);
    const dengaiView = engine.getViewForSeat(0).players[1];
    expect(dengaiView.marks['tian']).toBe(1);
    expect(dengaiView.publicZones['tian']?.[0].id).toBe(blackJudge.id);
    // 距离校验：邓艾拥有 1 田，与原本距离 2 的张飞1 距离降为 1
    expect(engine.getDistance(1, 3)).toBe(1);

    // 3. 验证判定者拒绝【颂威】时曹丕不摸牌
    const blackJudge2 = createCardFromSpec('da_j2', 'dodge', 'club', 6);
    engine.deck.putToTop([blackJudge2]);
    const cpHand2 = engine.getPlayer(0).hand.length;
    engine.runJudge(1, '测试判定', () => {});
    expect(engine.pendingRequest?.skillId).toBe('lin_songwei');
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, accepted: false }).ok,
    ).toBe(true);
    expect(engine.getPlayer(0).hand.length).toBe(cpHand2);

    // 4. 补足 3 枚「田」后进入邓艾准备阶段 -> 触发觉醒技【凿险】获得【急袭】，并发动【急袭】当【顺手牵羊】！
    const t2 = createCardFromSpec('da_t2', 'strike', 'club', 8);
    const t3 = createCardFromSpec('da_t3', 'dodge', 'diamond', 2);
    engine.getPlayer(1).zones['tian'].push(t2, t3);
    engine.getPlayer(1).marks['tian'] = 3;
    startTurn(engine, 1);
    expect(engine.getPlayer(1).maxHp).toBe(3);
    expect(engine.getPlayer(1).activeSkills.some((s) => s.id === 'shan_jixi')).toBe(true);

    const legal = engine.getViewForSeat(1).legalPlay!;
    expect(legal.usableActiveSkills.some((s) => s.skillId === 'shan_jixi')).toBe(true);
    expect(
      engine.handleAction(1, {
        type: 'USE_ACTIVE_SKILL',
        skillId: 'shan_jixi',
        handCardIds: [],
        equipSlots: [],
        targetSeat: 2,
      }).ok,
    ).toBe(true);
    expect(engine.getPlayer(1).marks['tian']).toBe(2);
  });
});
