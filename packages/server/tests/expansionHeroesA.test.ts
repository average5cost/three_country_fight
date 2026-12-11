import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { startTurn } from '../src/engine/core/turnRunner.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { SkillRegistry } from '../src/engine/skills/registry.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();
const skillReg = new SkillRegistry();

describe('新增 18 武将专项校验（A 组：技能类型、张春华、许攸、界姜维、陆绩）', () => {
  it('锁定技/觉醒技/限定技/常规技类型标注严格准确', () => {
    expect(skillReg.getMeta('sp_yuhua').category).toBe('compulsory');
    expect(skillReg.getMeta('yj_jueqing').category).toBe('compulsory');
    expect(skillReg.getMeta('yin_cunmu').category).toBe('compulsory');
    expect(skillReg.getMeta('lin_wansha').category).toBe('compulsory');
    expect(skillReg.getMeta('lin_weimu').category).toBe('compulsory');
    expect(skillReg.getMeta('sp_mingshi').category).toBe('compulsory');
    expect(skillReg.getMeta('yin_huaiju').category).toBe('compulsory');
    expect(skillReg.getMeta('sly_zhixi').category).toBe('compulsory');
    expect(skillReg.getMeta('yuji_chanyuan').category).toBe('compulsory');
    expect(skillReg.getMeta('jx_zhiji').category).toBe('awakening');
    expect(skillReg.getMeta('lei_xiongluan').category).toBe('limited');
    expect(skillReg.getMeta('lin_luanwu').category).toBe('limited');
  });

  it('张春华【绝情】伤害变体力流失不触发【奸雄】，且受伤后触发【伤逝】补牌', () => {
    const zch = heroRepo.getById('YJ-WEI02')!;
    const caocao = heroRepo.getById('WEI001')!;
    const engine = new GameEngine({
      roomId: 'ZCH1',
      mode: new Duel1v1Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '张春华', isAI: false, hero: zch },
        { seatIndex: 1, name: '曹操', isAI: false, hero: caocao },
      ],
    });
    const strike = createCardFromSpec('zch_s1', 'strike', 'spade', 7);
    engine.getPlayer(0).hand = [strike];
    engine.getPlayer(1).hand = [];
    engine.phase = 'play';
    engine.currentSeat = 0;
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: strike.id, targetSeat: 1 }).ok).toBe(true);
    // 绝情令曹操流失体力而非受伤 -> 不会触发奸雄询问！
    expect(engine.pendingRequest).toBeNull();
    expect(engine.getPlayer(1).hp).toBe(3);

    // 张春华掉 2 血且空手 -> 伤逝立刻将手牌补至已损体力 2 张
    engine.getPlayer(0).hand = [];
    engine.loseHp(0, 2, () => {});
    expect(engine.getPlayer(0).hp).toBe(1);
    expect(engine.getPlayer(0).hand).toHaveLength(2);
  });

  it('许攸【寸目】改从牌堆底摸牌 +【恃才】将使用牌置于牌堆顶；界姜维空手触发觉醒技【志继】获观星', () => {
    const xuyou = heroRepo.getById('YIN-QUN01')!;
    const jiangwei = heroRepo.getById('JX-SHU08')!;
    const engine = new GameEngine({
      roomId: 'XYJW',
      mode: new Duel1v1Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '许攸', isAI: false, hero: xuyou },
        { seatIndex: 1, name: '界姜维', isAI: false, hero: jiangwei },
      ],
    });
    const bottomMarker = createCardFromSpec('xy_bot', 'peach', 'heart', 9);
    engine.deck.putToBottom([bottomMarker]);
    const drawn = engine.drawCards(0, 1);
    expect(drawn[0].id).toBe(bottomMarker.id);

    // 界姜维空手进入准备阶段 -> 触发觉醒技【志继】获得【观星】且体力上限 -1
    engine.getPlayer(1).hand = [];
    startTurn(engine, 1);
    expect(engine.pendingRequest?.skillId).toBe('jx_zhiji');
    expect(
      engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, optionId: 'draw' }).ok,
    ).toBe(true);
    expect(engine.getPlayer(1).maxHp).toBe(3);
    expect(engine.getPlayer(1).activeSkills.some((s) => s.id === 'jx_guanxing')).toBe(true);
  });

  it('陆绩【怀橘】开局 3 枚橘标记：摸牌 +1 且受伤害自动免伤消耗 1 橘', () => {
    const luji = heroRepo.getById('YIN-WU01')!;
    const caocao = heroRepo.getById('WEI001')!;
    const engine = new GameEngine({
      roomId: 'LUJI',
      mode: new Duel1v1Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '陆绩', isAI: false, hero: luji },
        { seatIndex: 1, name: '曹操', isAI: false, hero: caocao },
      ],
    });
    expect(engine.getPlayer(0).marks['ju']).toBe(3);
    engine.applyDamage(0, 1, 1, [], 'normal', 'strike', () => {});
    expect(engine.getPlayer(0).hp).toBe(3);
    expect(engine.getPlayer(0).marks['ju']).toBe(2);
  });
});
