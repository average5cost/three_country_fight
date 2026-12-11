import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { decideBotAction } from '../src/engine/ai/botController.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { Identity8Mode } from '../src/engine/modes/identity.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

describe('新增 18 武将专项校验（B 组：于吉蛊惑缠怨、贾诩帷幕完杀、诸葛果、全 18 将 AI 压测）', () => {
  it('于吉【蛊惑】假牌被质疑则作废且质疑者摸 1 牌；真牌被质疑则质疑者获【缠怨】且 1 血白板', () => {
    const yuji = heroRepo.getById('FENG-QUN02')!;
    const caocao = heroRepo.getById('WEI001')!;
    const engine = new GameEngine({
      roomId: 'YUJI1',
      mode: new Duel1v1Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '于吉', isAI: false, hero: yuji },
        { seatIndex: 1, name: '曹操', isAI: false, hero: caocao },
      ],
    });
    const fakeCard = createCardFromSpec('yj_fake', 'strike', 'spade', 5);
    const realCard = createCardFromSpec('yj_real', 'wuzhong', 'heart', 7);
    engine.getPlayer(0).hand = [fakeCard, realCard];
    engine.getPlayer(1).hand = [];
    engine.phase = 'play';
    engine.currentSeat = 0;

    // 1. 假牌蛊惑声明【无中生有】-> 曹操质疑成功 -> 作废且曹操摸 1 牌
    expect(
      engine.handleAction(0, { type: 'USE_ACTIVE_SKILL', skillId: 'feng_guhuo', handCardIds: [fakeCard.id], equipSlots: [] }).ok,
    ).toBe(true);
    expect(engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, optionId: 'wuzhong' }).ok).toBe(true);
    expect(engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, optionId: 'question' }).ok).toBe(true);
    expect(engine.getPlayer(1).hand).toHaveLength(1);
    expect(engine.getPlayer(0).hand).toHaveLength(1);

    // 2. 重置本回合标记，真牌【无中生有】蛊惑 -> 曹操质疑失败 -> 曹操获锁定技【缠怨】，1 血时【奸雄】失效！
    engine.guhuoUsedThisTurn = false;
    engine.getPlayer(1).hand = [];
    engine.getPlayer(1).hp = 2;
    expect(
      engine.handleAction(0, { type: 'USE_ACTIVE_SKILL', skillId: 'feng_guhuo', handCardIds: [realCard.id], equipSlots: [] }).ok,
    ).toBe(true);
    expect(engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest!.id, optionId: 'wuzhong' }).ok).toBe(true);
    expect(engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, optionId: 'question' }).ok).toBe(true);
    expect(engine.getPlayer(1).hp).toBe(1);
    expect(engine.getPlayer(1).activeSkills.some((s) => s.id === 'yuji_chanyuan')).toBe(true);
    // 缠怨锁定技生效：1 血时其他技能（奸雄）失效，仅保留缠怨本身
    const enabledAt1Hp = engine.getEnabledSkills(engine.getPlayer(1)).map((s) => s.meta.id);
    expect(enabledAt1Hp).toEqual(['yuji_chanyuan']);
  });

  it('贾诩【帷幕】免疫黑色锦囊；诸葛果装备牌触发【祈禳】摸锦囊', () => {
    const jiaxu = heroRepo.getById('LIN-QUN01')!;
    const zgg = heroRepo.getById('SP-SHU01')!;
    const engine = new GameEngine({
      roomId: 'JXZGG',
      mode: new Duel1v1Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '诸葛果', isAI: false, hero: zgg },
        { seatIndex: 1, name: '贾诩', isAI: false, hero: jiaxu },
      ],
    });
    const blackDuel = createCardFromSpec('jx_bd', 'duel', 'spade', 1);
    const redDuel = createCardFromSpec('jx_rd', 'duel', 'heart', 1);
    expect(
      engine.canTargetWithCard(engine.getPlayer(1), 'duel', {
        asCardKey: 'duel',
        asCardName: '决斗',
        sourceCards: [blackDuel],
        effectiveSuit: 'spade',
        effectiveColor: 'black',
        nature: 'normal',
      }),
    ).toBe(false);
    expect(
      engine.canTargetWithCard(engine.getPlayer(1), 'duel', {
        asCardKey: 'duel',
        asCardName: '决斗',
        sourceCards: [redDuel],
        effectiveSuit: 'heart',
        effectiveColor: 'red',
        nature: 'normal',
      }),
    ).toBe(true);

    const beforeHand = engine.getPlayer(0).hand.length;
    const sword = createCardFromSpec('zgg_eq', 'qinggang_sword', 'spade', 6);
    engine.equipCard(0, sword);
    expect(engine.getPlayer(0).hand.length).toBe(beforeHand + 1);
    expect(engine.getPlayer(0).hand[beforeHand].type).toBe('trick');
  });

  it('全部 18 名新武将混编军八全自动 AI 压测（6 局）：0 死锁且 108 张牌严格守恒', () => {
    const newIds = [
      'SP-SHU01', 'SP-SHU02', 'SP-WU01', 'YJ-WEI02', 'YIN-QUN01', 'JX-WEI08',
      'LEI-QUN01', 'JX-SHU08', 'SHAN-WU02', 'YIN-SHU01', 'LIN-QUN01', 'SP-QUN01',
      'JX-SHU09', 'YIN-WU01', 'SP-SHU03', 'LEI-WEI01', 'LIN-WU02', 'FENG-QUN02',
    ];
    for (let g = 0; g < 6; g++) {
      const seats = Array.from({ length: 8 }, (_, idx) => {
        const hero = heroRepo.getById(newIds[(g * 3 + idx) % newIds.length])!;
        return { seatIndex: idx, name: hero.name, isAI: true, hero };
      });
      const engine = new GameEngine({ roomId: `EXP8_${g}`, mode: new Identity8Mode(), seats });
      let steps = 0;
      while (engine.phase !== 'game_over' && steps < 4000) {
        const actorSeat = engine.pendingRequest ? engine.pendingRequest.targetSeat : engine.currentSeat;
        const action = decideBotAction(engine, actorSeat);
        if (!action) break;
        const res = engine.handleAction(actorSeat, action);
        expect(res.ok).toBe(true);
        steps++;
      }
      expect(engine.phase).toBe('game_over');
      const allIds = engine.debugGetAllCardIds();
      expect(allIds).toHaveLength(108);
      expect(new Set(allIds).size).toBe(108);
    }
  });
});
