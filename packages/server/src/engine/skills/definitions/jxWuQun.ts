import { formatRank, SUIT_SYMBOL } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const JX_WU_QUN_SKILLS: SkillDefinition[] = [
  // ======================== 界甘宁：奋威（限定技） ========================
  {
    meta: {
      id: 'jx_fenwei',
      name: '奋威',
      category: 'limited',
      desc: '限定技，准备阶段若你已受伤，你可以回复 1 点体力并摸两张牌（或用于抵挡群攻节奏）。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if (player.usedLimitedSkills.has('jx_fenwei') || player.hp >= player.maxHp) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'jx_fenwei',
          '奋威',
          '限定技：是否发动【奋威】回复 1 点体力并摸 2 张牌？',
          (accepted) => {
            if (accepted) {
              player.usedLimitedSkills.add('jx_fenwei');
              engine.heal(player.seatIndex, 1);
              engine.drawCards(player.seatIndex, 2);
              engine.addLog('skill', `${player.name}发动限定技【奋威】，回复 1 点体力并摸 2 张牌！`);
            }
            next();
          },
        );
      },
    },
  },

  // ======================== 界吕蒙：勤学（觉醒技）、攻心 ========================
  {
    meta: {
      id: 'jx_qinxue',
      name: '勤学',
      category: 'awakening',
      desc: '觉醒技，准备阶段，若你的手牌数比体力值多 3 或更多（7人及以上改为 2），你减 1 点体力上限并获得【攻心】。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if (player.usedLimitedSkills.has('jx_qinxue')) {
          next();
          return;
        }
        const diffNeed = engine.players.length >= 7 ? 2 : 3;
        if (player.hand.length - player.hp < diffNeed) {
          next();
          return;
        }
        player.usedLimitedSkills.add('jx_qinxue');
        player.maxHp = Math.max(1, player.maxHp - 1);
        player.hp = Math.min(player.hp, player.maxHp);
        engine.acquireSkill(player.seatIndex, 'jx_gongxin', 'acquired');
        engine.addLog('skill', `${player.name}觉醒【勤学】！体力上限 -1，永久获得技能【攻心】！`);
        next();
      },
    },
  },
  {
    meta: {
      id: 'jx_gongxin',
      name: '攻心',
      category: 'normal',
      desc: '出牌阶段限一次，你可以观看一名其他角色的手牌，若其中有红桃牌，弃置其一张红桃手牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['jx_gongxin']) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hand.length > 0);
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_gongxin',
          skillName: '攻心',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '查看一名其他角色手牌并直接弃置其中一张红桃牌（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hand.length > 0);
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || player.turnFlags.usedSkills['jx_gongxin']) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_gongxin'] = true;
        const target = engine.getPlayer(targetSeat);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '攻心', 'skill');
        const heart = target.hand.find((c) => engine.getEffectiveSuit(c, target) === 'heart');
        if (heart) {
          const [removed] = engine.removeHandCards(targetSeat, [heart.id]);
          if (removed) engine.deck.discard([removed]);
          engine.addLog(
            'skill',
            `${player.name}发动【攻心】，弃置了${target.name}的 ${SUIT_SYMBOL[heart.suit]}${formatRank(heart.rank)}【${heart.name}】！`,
          );
        } else {
          engine.addLog('skill', `${player.name}对${target.name}发动【攻心】，其手中并无红桃牌。`);
        }
        done();
      },
    },
  },
  // ======================== 界大乔：国色（使用方块当乐并摸 1 牌） ========================
  {
    meta: {
      id: 'jx_guose',
      name: '国色',
      category: 'normal',
      desc: '出牌阶段限一次，你可以将一张方块牌当【乐不思蜀】使用，然后摸一张牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['jx_guose']) return null;
        const diamondIds = player.hand
          .filter((c) => engine.getEffectiveSuit(c, player) === 'diamond')
          .map((c) => c.id);
        if (diamondIds.length === 0) return null;
        const targets = engine.cardRegistry.get('lebusishu')!.getValidTargets(engine, player);
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_guose',
          skillName: '国色',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: diamondIds,
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '选择 1 张方块手牌当【乐不思蜀】贴给目标，并额外摸 1 张牌（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine.cardRegistry.get('lebusishu')!.getValidTargets(engine, player);
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_guose'] = true;
        const [card] = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        if (!card) {
          done();
          return;
        }
        engine.placeJudgeCard(targetSeat, card);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '界国色', 'trick');
        engine.drawCards(player.seatIndex, 1);
        engine.addLog('skill', `${player.name}发动界【国色】，将方块牌当【乐不思蜀】贴给${engine.getPlayer(targetSeat).name}并摸 1 牌！`);
        done();
      },
    },
  },

  // ======================== 界华佗：除疠 ========================
  {
    meta: {
      id: 'jx_chuli',
      name: '除疠',
      category: 'normal',
      desc: '出牌阶段限一次，弃置你和一名其他角色各一张牌；被弃置黑桃牌的角色各摸一张牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['jx_chuli'] || player.hand.length === 0) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getTargetZoneOptions(s).length > 0);
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_chuli',
          skillName: '除疠',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '弃置自己 1 张手牌与目标 1 张牌，被弃黑桃者摸 1 牌（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getTargetZoneOptions(s).length > 0);
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_chuli'] = true;
        const [selfDrop] = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        if (selfDrop) {
          engine.deck.discard([selfDrop]);
          if (selfDrop.suit === 'spade') engine.drawCards(player.seatIndex, 1);
        }
        engine.recordActionArrow(player.seatIndex, [targetSeat], '除疠', 'skill');
        engine.requestChooseTargetCard(
          player.seatIndex,
          targetSeat,
          `【除疠】：请选择弃置 ${engine.getPlayer(targetSeat).name} 的一张牌`,
          (picked) => {
            if (picked) {
              engine.deck.discard([picked]);
              if (picked.suit === 'spade') engine.drawCards(targetSeat, 1);
              engine.addLog('skill', `${player.name}发动【除疠】，弃置了${engine.getPlayer(targetSeat).name}的【${picked.name}】。`);
            }
            done();
          },
        );
      },
    },
  },

  // ======================== 界吕布：利驭 ========================
  {
    meta: {
      id: 'jx_liyu',
      name: '利驭',
      category: 'normal',
      desc: '当你使用【杀】对其他角色造成伤害后，你可以获得其区域里的一张牌，若此牌不为装备牌，其摸一张牌。',
    },
    hooks: {
      onDamageDealt(engine, source, event, next) {
        if (!source.alive || event.viaCardKey !== 'strike' || event.targetSeat === source.seatIndex) {
          next();
          return;
        }
        const victim = engine.getPlayer(event.targetSeat);
        if (!victim.alive || engine.getTargetZoneOptions(victim.seatIndex).length === 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          source.seatIndex,
          'jx_liyu',
          '利驭',
          `对${victim.name}造成【杀】伤害，是否发动【利驭】获得其 1 张牌？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            engine.requestChooseTargetCard(
              source.seatIndex,
              victim.seatIndex,
              `【利驭】：请选择获得 ${victim.name} 的一张牌`,
              (picked) => {
                if (picked) {
                  source.hand.push(picked);
                  if (picked.type !== 'equip') engine.drawCards(victim.seatIndex, 1);
                  engine.addLog('skill', `${source.name}发动【利驭】获得了${victim.name}的一张牌。`);
                }
                next();
              },
            );
          },
        );
      },
    },
  },
];
