import { formatRank } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const EXP_SHU2_SKILLS: SkillDefinition[] = [
  // ======================== 严颜：拒战（转换技） ========================
  {
    meta: {
      id: 'yin_juzhan',
      name: '拒战',
      category: 'normal',
      desc: '转换技：阳，你成为其他角色【杀】的目标后，可与其各摸 1 牌且其本回合不能再对你用牌；阴，你用【杀】指定目标后，可获得其 1 牌且你本回合不能再对其用牌。',
    },
    hooks: {
      onBecomingStrikeTarget(engine, attacker, target, _ctx, next) {
        if ((target.marks['juzhan_yin'] ?? 0) !== 0 || attacker.seatIndex === target.seatIndex) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          target.seatIndex,
          'yin_juzhan',
          '拒战·阳',
          `是否发动【拒战（阳）】与${attacker.name}各摸 1 张牌，并令其本回合不能再对你使用牌？`,
          (accepted) => {
            if (accepted) {
              target.marks['juzhan_yin'] = 1;
              engine.drawCards(target.seatIndex, 1);
              engine.drawCards(attacker.seatIndex, 1);
              if (!attacker.turnFlags.blockedTargetSeats.includes(target.seatIndex)) {
                attacker.turnFlags.blockedTargetSeats.push(target.seatIndex);
              }
              engine.addLog('skill', `${target.name}发动【拒战（阳）】，与${attacker.name}各摸 1 牌，${attacker.name}本回合不能再对其用牌！`);
            }
            next();
          },
        );
      },
      canTriggerStrikeTargeted(engine, attacker, target) {
        return (
          (attacker.marks['juzhan_yin'] ?? 0) === 1 &&
          engine.getTargetZoneOptions(target.seatIndex, false).length > 0
        );
      },
      onStrikeTargeted(engine, attacker, target, _ctx, next) {
        if (
          (attacker.marks['juzhan_yin'] ?? 0) !== 1 ||
          engine.getTargetZoneOptions(target.seatIndex, false).length === 0
        ) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          attacker.seatIndex,
          'yin_juzhan',
          '拒战·阴',
          `是否发动【拒战（阴）】获得${target.name}的 1 张牌，且本回合不能再对其用牌？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            attacker.marks['juzhan_yin'] = 0;
            if (!attacker.turnFlags.blockedTargetSeats.includes(target.seatIndex)) {
              attacker.turnFlags.blockedTargetSeats.push(target.seatIndex);
            }
            engine.requestChooseTargetCard(
              attacker.seatIndex,
              target.seatIndex,
              `【拒战（阴）】：选择获得 ${target.name} 的一张牌`,
              (picked) => {
                if (picked) {
                  attacker.hand.push(picked);
                  engine.addLog('skill', `${attacker.name}发动【拒战（阴）】，获得了${target.name}的 1 张牌！`);
                }
                next();
              },
              false,
            );
          },
        );
      },
    },
  },

  // ======================== 张星彩：甚贤、枪舞 ========================
  {
    meta: {
      id: 'sp_shenxian',
      name: '甚贤',
      category: 'normal',
      desc: '每名角色的回合限一次，你的回合外，其他角色因弃置失去牌且其中含基本牌时，你可以摸一张牌。',
    },
    hooks: {
      onGlobalCardsDiscarded(engine, owner, actor, discarded) {
        if (
          engine.currentSeat === owner.seatIndex ||
          actor.seatIndex === owner.seatIndex ||
          engine.shenxianUsedThisTurn ||
          !discarded.some((c) => c.type === 'basic')
        ) {
          return;
        }
        engine.shenxianUsedThisTurn = true;
        engine.drawCards(owner.seatIndex, 1);
        engine.addLog('skill', `${owner.name}触发【甚贤】，因${actor.name}弃置基本牌而摸了 1 张牌！`);
      },
    },
  },
  {
    meta: {
      id: 'sp_qiangwu',
      name: '枪舞',
      category: 'normal',
      desc: '出牌阶段限一次，你可以判定：本回合点数小于判定牌的【杀】无距离限制，点数大于判定牌的【杀】不计入次数限制。',
    },
    active: {
      getUsage(_engine, player) {
        if (player.turnFlags.usedSkills['sp_qiangwu']) return null;
        return {
          skillId: 'sp_qiangwu',
          skillName: '枪舞',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '出牌阶段限一次：进行判定，按点数赋予【杀】无距或无限次效果',
        };
      },
      execute(engine, player, _payload, done) {
        player.turnFlags.usedSkills['sp_qiangwu'] = true;
        engine.runJudge(player.seatIndex, '枪舞', (res) => {
          player.turnFlags.qiangwuRank = res.rank;
          engine.addLog(
            'skill',
            `${player.name}发动【枪舞】判定为 ${formatRank(res.rank)}：本回合小于该点数的【杀】无距、大于该点数的【杀】无限次！`,
          );
          done();
        });
      },
    },
  },
];
