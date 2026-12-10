import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Identity5Mode } from '../src/engine/modes/identity.js';
import { Mode2v2Strategy } from '../src/engine/modes/mode2v2.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

function pickHero(code: string) {
  return heroRepo.getByCode(code).find((h) => h.edition === 'std')!;
}

describe('2v2 阵营场与 5人身份场核心规则', () => {
  it('2v2：一号位首回合少摸 1 牌，有人阵亡后存活队友补摸 1 牌，全灭分胜负', () => {
    const engine = new GameEngine({
      roomId: 'M2V2',
      mode: new Mode2v2Strategy(),
      seats: [
        { seatIndex: 0, name: '暖1', isAI: false, hero: pickHero('zhangfei') },
        { seatIndex: 1, name: '冷2', isAI: false, hero: pickHero('sunquan') },
        { seatIndex: 2, name: '冷3', isAI: false, hero: pickHero('caocao') },
        { seatIndex: 3, name: '暖4', isAI: false, hero: pickHero('guanyu') },
      ],
    });

    // 起始 4 牌 + 首回合少摸 1 牌(摸 1) = 5 牌
    expect(engine.getPlayer(0).hand).toHaveLength(5);

    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);
    const p2 = engine.getPlayer(2);
    const s1 = createCardFromSpec('m2_s1', 'strike', 'heart', 10);
    const s2 = createCardFromSpec('m2_s2', 'strike', 'diamond', 9);
    p0.hand = [s1, s2];
    p1.hp = 1;
    p1.hand = [];
    p2.hp = 1;
    p2.hand = [];
    const p2Before = p2.hand.length;

    // 击杀冷方 1 号位 -> 冷方存活队友 2 号位自动补摸 1 张牌！
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: s1.id, targetSeat: 1 }).ok).toBe(true);
    expect(p1.alive).toBe(false);
    expect(p2.hand.length).toBe(p2Before + 1);
    expect(engine.phase).toBe('play');

    // 再击杀冷方 2 号位（清空其手牌确保不闪）-> 暖色方胜利！
    p2.hand = [];
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: s2.id, targetSeat: 2 }).ok).toBe(true);
    expect(engine.phase).toBe('game_over');
    expect(engine.winnerSeats).toEqual([0, 3]);
  });

  it('5人身份场：主公+1血、击杀反贼摸 3 牌、主公误杀忠臣弃置全部手牌与装备', () => {
    const engine = new GameEngine({
      roomId: 'ID5',
      mode: new Identity5Mode(),
      rng: () => 0.9999, // 保持模板顺序：0主 1忠 2反 3反 4内
      seats: [
        { seatIndex: 0, name: '主', isAI: false, hero: pickHero('zhangfei') },
        { seatIndex: 1, name: '忠', isAI: false, hero: pickHero('sunquan') },
        { seatIndex: 2, name: '反1', isAI: false, hero: pickHero('caocao') },
        { seatIndex: 3, name: '反2', isAI: false, hero: pickHero('guanyu') },
        { seatIndex: 4, name: '内', isAI: false, hero: pickHero('zhaoyun') },
      ],
    });

    const lord = engine.getPlayer(0);
    const loyalist = engine.getPlayer(1);
    const rebel1 = engine.getPlayer(2);
    expect(lord.role).toBe('lord');
    expect(lord.maxHp).toBe(5); // 4 + 1
    expect(engine.currentSeat).toBe(0);

    // 验证视角脱敏：0 号位看不到其他暗置身份
    const view0 = engine.getViewForSeat(0);
    expect(view0.players[0].roleVisible).toBe(true);
    expect(view0.players[1].roleVisible).toBe(false);

    // 1. 击杀反贼1 -> 主公摸 3 张牌
    const killRebelStrike = createCardFromSpec('id_s1', 'strike', 'heart', 8);
    const killLoyalistStrike = createCardFromSpec('id_s2', 'strike', 'diamond', 8);
    const weapon = createCardFromSpec('id_w1', 'qinggang_sword', 'spade', 6);
    const armor = createCardFromSpec('id_a1', 'renwang_shield', 'club', 2);
    lord.hand = [killRebelStrike, killLoyalistStrike];
    lord.equip.weapon = weapon;
    lord.equip.armor = armor;
    // 确保全场无桃可救
    for (let s = 1; s < 5; s++) engine.getPlayer(s).hand = [];
    rebel1.hp = 1;
    loyalist.hp = 1;

    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: killRebelStrike.id, targetSeat: 2 }).ok).toBe(true);
    expect(rebel1.alive).toBe(false);
    expect(lord.hand).toHaveLength(1 + 3); // 剩 1 杀 + 击杀反贼摸 3 牌 = 4 张

    // 2. 主公误杀忠臣 -> 主公弃置全部手牌与全部装备！
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: killLoyalistStrike.id, targetSeat: 1 }).ok).toBe(true);
    expect(loyalist.alive).toBe(false);
    expect(lord.hand).toHaveLength(0);
    expect(lord.equip.weapon).toBeNull();
    expect(lord.equip.armor).toBeNull();

    // 3. 验证【南蛮入侵】指向除使用者外的全部存活角色（此时仅 3、4 号位存活）
    const nanman = createCardFromSpec('id_nm', 'nanman', 'spade', 7);
    lord.hand = [nanman];
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: nanman.id }).ok).toBe(true);
    expect(engine.getViewForSeat(0).activeArrow?.fromSeat).toBe(0);
    expect(engine.getViewForSeat(0).activeArrow?.toSeats).toEqual([3, 4]);
    expect(engine.getViewForSeat(0).activeArrow?.kind).toBe('trick');
  });
});
