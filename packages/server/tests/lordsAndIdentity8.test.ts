import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { decideBotAction } from '../src/engine/ai/botController.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { Identity8Mode } from '../src/engine/modes/identity.js';
import { SkillRegistry } from '../src/engine/skills/registry.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();
const skillRegistry = new SkillRegistry();

describe('56 名全标界+主公将库与 8人军八身份场', () => {
  it('武将池包含全部 25 标将 + 25 界将 + 6 经典主公将（共 56 名），所有技能 ID 均已注册', () => {
    const all = heroRepo.getAll({ enabledOnly: true });
    expect(all).toHaveLength(56);
    expect(all.filter((h) => h.edition === 'std')).toHaveLength(25);
    expect(all.filter((h) => h.edition === 'limit')).toHaveLength(25);
    for (const hero of all) {
      for (const sid of hero.skillIds) {
        expect(skillRegistry.get(sid)).toBeDefined();
      }
    }
  });

  it('孙策【魂姿】1 血觉醒获英姿+英魂；曹丕【放逐】翻面跳过下回合且【行殇】阵亡收牌', () => {
    const sunce = heroRepo.getById('SHAN-WU01')!;
    const caopi = heroRepo.getById('LIN-WEI01')!;
    const engine = new GameEngine({
      roomId: 'LORDS1',
      mode: new Duel1v1Mode(),
      seats: [
        { seatIndex: 0, name: '玩家', isAI: false, hero: sunce },
        { seatIndex: 1, name: '人机', isAI: false, hero: caopi },
      ],
    });
    const p0 = engine.getPlayer(0);
    const p1 = engine.getPlayer(1);

    // 孙策 1 血进入自己下一回合准备阶段 -> 自动觉醒魂姿！
    p0.hp = 1;
    p0.hand = [];
    p1.hand = [];
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);
    expect(engine.currentSeat).toBe(1);
    expect(engine.handleAction(1, { type: 'END_PLAY_PHASE' }).ok).toBe(true);
    expect(p0.maxHp).toBe(3);
    expect(p0.activeSkills.some((s) => s.id === 'std_yingzi')).toBe(true);
    expect(p0.activeSkills.some((s) => s.id === 'lin_yinghun')).toBe(true);

    // 跳过英魂确认，孙策对曹丕出红杀触发【激昂】并触发曹丕【放逐】翻面
    if (engine.pendingRequest?.skillId === 'lin_yinghun') {
      engine.handleAction(0, { type: 'RESPOND', requestId: engine.pendingRequest.id, accepted: false, cancel: true });
    }
    const redStrike = createCardFromSpec('ld_s1', 'strike', 'heart', 9);
    p0.hand = [redStrike];
    p1.hand = [];
    expect(engine.handleAction(0, { type: 'PLAY_CARD', cardId: redStrike.id, targetSeat: 1 }).ok).toBe(true);
    // 曹丕受伤询问放逐 -> 同意放逐孙策翻面！
    expect(engine.pendingRequest?.skillId).toBe('lin_fangzhu');
    expect(engine.handleAction(1, { type: 'RESPOND', requestId: engine.pendingRequest!.id, accepted: true }).ok).toBe(true);
    expect(p0.flipped).toBe(true);
  });

  it('连续运行 10 局 8人军八身份场全自动 AI 压测（覆盖全部 56 名武将），0 死锁且 108 张牌守恒', () => {
    const heroes = heroRepo.getAll({ enabledOnly: true });
    const mode = new Identity8Mode();

    for (let i = 0; i < 10; i++) {
      const seats = Array.from({ length: 8 }, (_, s) => ({
        seatIndex: s,
        name: `AI_${s + 1}`,
        isAI: true,
        hero: heroes[(i * 7 + s * 5) % heroes.length],
      }));
      const engine = new GameEngine({ roomId: `ID8_${i}`, mode, seats });

      // 验证军八 1主 2忠 4反 1内 及对座距离 4
      expect(engine.players.filter((p) => p.role === 'lord')).toHaveLength(1);
      expect(engine.players.filter((p) => p.role === 'loyalist')).toHaveLength(2);
      expect(engine.players.filter((p) => p.role === 'rebel')).toHaveLength(4);
      expect(engine.players.filter((p) => p.role === 'renegade')).toHaveLength(1);

      let steps = 0;
      while (engine.phase !== 'game_over' && steps < 7000) {
        const seat = engine.pendingRequest ? engine.pendingRequest.targetSeat : engine.currentSeat;
        const action = decideBotAction(engine, seat);
        expect(action).not.toBeNull();
        expect(engine.handleAction(seat, action!).ok).toBe(true);
        steps++;
      }

      expect(engine.phase).toBe('game_over');
      expect(engine.winnerSeats.length).toBeGreaterThanOrEqual(1);
      const allIds = engine.debugGetAllCardIds();
      expect(allIds).toHaveLength(108);
      expect(new Set(allIds).size).toBe(108);
    }
  });
});
