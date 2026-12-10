import type { SkillDefinition } from '../types.js';

export const QUN_SKILLS: SkillDefinition[] = [
  // ======================== 标华佗：急救、青囊 ========================
  {
    meta: {
      id: 'std_jijiu',
      name: '急救',
      category: 'normal',
      desc: '你的回合外，你可以将一张红色牌（手牌或红色装备）当【桃】使用。',
    },
    conversions: [
      {
        asCardKey: 'peach',
        contexts: ['ask_peach'],
        allowEquip: true,
        canUseInContext: (engine, player) => engine.currentSeat !== player.seatIndex,
        cardFilter: (engine, player, card) => engine.getEffectiveColor(card, player) === 'red',
        hint: '回合外可选择一张红色牌当【桃】自救',
      },
    ],
  },
  {
    meta: {
      id: 'std_qingnang',
      name: '青囊',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置一张手牌，回复1点体力。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['std_qingnang'] || player.hand.length === 0) return null;
        const injured = engine
          .getClockwiseAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hp < engine.getPlayer(s).maxHp);
        if (injured.length === 0) return null;
        return {
          skillId: 'std_qingnang',
          skillName: '青囊',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: injured,
          hint: '弃置 1 张手牌，令一名已受伤角色回复 1 点体力（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        if (player.turnFlags.usedSkills['std_qingnang'] || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        const injured = engine
          .getClockwiseAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hp < engine.getPlayer(s).maxHp);
        const targetSeat = payload.targetSeat ?? injured[0];
        if (targetSeat === undefined) {
          done();
          return;
        }
        player.turnFlags.usedSkills['std_qingnang'] = true;
        const removed = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.discard(removed);
        engine.heal(targetSeat, 1);
        const target = engine.getPlayer(targetSeat);
        if (targetSeat !== player.seatIndex) {
          engine.recordActionArrow(player.seatIndex, [targetSeat], '青囊', 'skill');
        }
        engine.addLog('heal', `${player.name}发动【青囊】，弃置 1 张手牌令${target.name}回复 1 点体力。`);
        done();
      },
    },
  },

  // ======================== 标/界吕布：无双 ========================
  {
    meta: {
      id: 'std_wushuang',
      name: '无双',
      category: 'compulsory',
      desc: '锁定技，你使用【杀】时目标需连续打出两张【闪】才能抵消；与你【决斗】的角色每次需连续打出两张【杀】。',
    },
    modifiers: {
      requiredDodgesForStrike: () => 2,
      requiredStrikesForDuel: () => 2,
    },
  },

  // ======================== 标貂蝉：闭月 ========================
  {
    meta: {
      id: 'std_biyue',
      name: '闭月',
      category: 'normal',
      desc: '结束阶段，你可以摸一张牌。',
    },
    hooks: {
      onEndPhase(engine, player, next) {
        engine.drawCards(player.seatIndex, 1);
        engine.addLog('skill', `${player.name}触发【闭月】，结束阶段摸了 1 张牌。`);
        next();
      },
    },
  },
];
