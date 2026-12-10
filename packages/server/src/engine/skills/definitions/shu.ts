import type { SkillDefinition } from '../types.js';

export const SHU_SKILLS: SkillDefinition[] = [
  // ======================== 标关羽：武圣 ========================
  {
    meta: {
      id: 'std_wusheng',
      name: '武圣',
      category: 'normal',
      desc: '你可以将一张红色牌（手牌或红色装备）当【杀】使用或打出。',
    },
    conversions: [
      {
        asCardKey: 'strike',
        contexts: ['play', 'ask_strike'],
        allowEquip: true,
        cardFilter: (engine, player, card) => engine.getEffectiveColor(card, player) === 'red',
        hint: '选择一张红色手牌或红色装备当【杀】使用或打出',
      },
    ],
  },

  // ======================== 界关羽：武圣 ========================
  {
    meta: {
      id: 'jx_wusheng',
      name: '武圣',
      category: 'normal',
      desc: '你可以将一张红色牌当【杀】使用或打出；你使用方块【杀】无距离限制。',
    },
    modifiers: {
      ignoreStrikeDistance(_engine, _player, cardUse) {
        return cardUse.effectiveSuit === 'diamond';
      },
    },
    conversions: [
      {
        asCardKey: 'strike',
        contexts: ['play', 'ask_strike'],
        allowEquip: true,
        cardFilter: (engine, player, card) => engine.getEffectiveColor(card, player) === 'red',
        hint: '选择一张红色手牌或红色装备当【杀】使用或打出（方块杀无视距离）',
      },
    ],
  },

  // ======================== 标/界张飞：咆哮、界替身 ========================
  {
    meta: {
      id: 'std_paoxiao',
      name: '咆哮',
      category: 'compulsory',
      desc: '锁定技，你使用【杀】无次数限制。',
    },
    modifiers: {
      unlimitedStrike: () => true,
    },
  },
  {
    meta: {
      id: 'jx_tishen',
      name: '替身',
      category: 'limited',
      desc: '限定技，准备阶段，你可以将体力回复至等同于你上回合结束时的体力值，然后摸等量张牌。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if (player.usedLimitedSkills.has('jx_tishen')) {
          next();
          return;
        }
        const recoverAmount = Math.min(player.maxHp, player.lastTurnEndHp) - player.hp;
        if (recoverAmount <= 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'jx_tishen',
          '替身',
          `限定技：是否发动【替身】回复 ${recoverAmount} 点体力并摸 ${recoverAmount} 张牌？`,
          (accepted) => {
            if (accepted) {
              player.usedLimitedSkills.add('jx_tishen');
              engine.heal(player.seatIndex, recoverAmount);
              engine.drawCards(player.seatIndex, recoverAmount);
              engine.addLog(
                'skill',
                `${player.name}发动限定技【替身】，回复 ${recoverAmount} 点体力并摸 ${recoverAmount} 张牌！`,
              );
            }
            next();
          },
        );
      },
    },
  },

  // ======================== 标赵云：龙胆 ========================
  {
    meta: {
      id: 'std_longdan',
      name: '龙胆',
      category: 'normal',
      desc: '你可以将一张【杀】当【闪】、【闪】当【杀】使用或打出。',
    },
    conversions: [
      {
        asCardKey: 'strike',
        contexts: ['play', 'ask_strike'],
        allowEquip: false,
        cardFilter: (_engine, _player, card) => card.key === 'dodge',
        hint: '选择一张【闪】当【杀】使用或打出',
      },
      {
        asCardKey: 'dodge',
        contexts: ['ask_dodge'],
        allowEquip: false,
        cardFilter: (_engine, _player, card) => card.key === 'strike',
        hint: '选择一张【杀】当【闪】打出',
      },
    ],
  },

  // ======================== 标马超：马术、铁骑 ========================
  {
    meta: {
      id: 'std_mashu',
      name: '马术',
      category: 'compulsory',
      desc: '锁定技，你计算与其他角色的距离时，始终-1。',
    },
    modifiers: {
      distanceFrom: () => -1,
    },
  },
  {
    meta: {
      id: 'std_tieqi',
      name: '铁骑',
      category: 'normal',
      desc: '当你使用【杀】指定目标后，你可以进行判定，若结果为红色，该角色不能使用【闪】响应此【杀】。',
    },
    hooks: {
      onStrikeTargeted(engine, attacker, target, strikeCtx, next) {
        engine.requestConfirmSkill(
          attacker.seatIndex,
          'std_tieqi',
          '铁骑',
          `对${target.name}出【杀】，是否发动【铁骑】判定（红色不可闪避）？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            engine.addLog('skill', `${attacker.name}发动【铁骑】！`);
            engine.runJudge(attacker.seatIndex, '铁骑', (result) => {
              if (result.color === 'red') {
                strikeCtx.unblockable = true;
                engine.addLog('skill', `【铁骑】判定为红色，${target.name}无法使用【闪】响应此【杀】！`);
              } else {
                engine.addLog('judge', `【铁骑】判定为黑色，未触发不可闪避。`);
              }
              next();
            });
          },
        );
      },
    },
  },

  // ======================== 标黄月英：集智、奇才 ========================
  {
    meta: {
      id: 'std_jizhi',
      name: '集智',
      category: 'normal',
      desc: '当你使用一张非延时类锦囊牌时，你可以摸一张牌。',
    },
    hooks: {
      onCardUsed(engine, player, cardUse, next) {
        const def = engine.getCardDef(cardUse.asCardKey);
        if (def.subType !== 'trick_normal') {
          next();
          return;
        }
        engine.drawCards(player.seatIndex, 1);
        engine.addLog('skill', `${player.name}触发【集智】，摸了 1 张牌。`);
        next();
      },
    },
  },
  {
    meta: {
      id: 'std_qicai',
      name: '奇才',
      category: 'compulsory',
      desc: '锁定技，你使用锦囊牌无距离限制。',
    },
    modifiers: {
      ignoreTrickDistance: () => true,
    },
  },
];
