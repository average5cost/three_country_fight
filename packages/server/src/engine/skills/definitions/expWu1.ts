import type { EquipSlot } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'horsePlus', 'horseMinus'];

export const EXP_WU1_SKILLS: SkillDefinition[] = [
  // ======================== 孙鲁育：魅步、止息（衍生锁定技）、穆穆 ========================
  {
    meta: {
      id: 'sp_meibu',
      name: '魅步',
      category: 'normal',
      desc: '其他角色的出牌阶段开始时，若你在其攻击范围内，你可弃置 1 张牌令其本回合获得锁定技【止息】；若弃牌不为【杀】或黑色锦囊，其与你距离视为 1。',
    },
    hooks: {
      onGlobalPlayPhaseStart(engine, owner, actor, next) {
        if (
          owner.seatIndex === actor.seatIndex ||
          owner.hand.length === 0 ||
          engine.getDistance(actor.seatIndex, owner.seatIndex) > engine.getAttackRange(actor)
        ) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          owner.seatIndex,
          'sp_meibu',
          '魅步',
          `${actor.name}进入出牌阶段且你在其攻击范围内，是否发动【魅步】弃置 1 张手牌令其本回合获得【止息】？`,
          (accepted) => {
            if (!accepted || owner.hand.length === 0) { next(); return; }
            engine.setPending({
              type: 'discard_cards',
              targetSeat: owner.seatIndex,
              prompt: `【魅步】：选择弃置 1 张手牌令 ${actor.name} 获得【止息】`,
              canCancel: false,
              minCount: 1,
              maxCount: 1,
              validHandCardIds: owner.hand.map((c) => c.id),
              resolve: (res) => {
                const cid = res.handCardIds?.[0] ?? owner.hand[0].id;
                const [card] = engine.removeHandCards(owner.seatIndex, [cid]);
                if (card) {
                  engine.discardCardsWithNotify(owner.seatIndex, [card]);
                  engine.acquireSkill(actor.seatIndex, 'sly_zhixi', 'acquired', true);
                  const isSafe = card.key === 'strike' || (card.type === 'trick' && card.color === 'black');
                  if (!isSafe && !actor.turnFlags.meibuDistanceOneSeats.includes(owner.seatIndex)) {
                    actor.turnFlags.meibuDistanceOneSeats.push(owner.seatIndex);
                  }
                  engine.recordActionArrow(owner.seatIndex, [actor.seatIndex], '魅步', 'skill');
                  engine.addLog('skill', `${owner.name}发动【魅步】，令${actor.name}本回合获得锁定技【止息】！`);
                }
                next();
              },
            });
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'sly_zhixi',
      name: '止息',
      category: 'compulsory',
      desc: '锁定技，出牌阶段你至多使用体力值张牌，且使用锦囊牌后本回合不能再使用牌。',
    },
  },
  {
    meta: {
      id: 'sp_mumu',
      name: '穆穆',
      category: 'normal',
      desc: '出牌阶段开始时，你可以选择：弃置一名其他角色装备区 1 张牌；或获得场上 1 张防具牌（本回合不能使用【杀】）。',
    },
    hooks: {
      onPlayPhaseStart(engine, player, next) {
        const equipTargets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => SLOTS.some((sl) => Boolean(engine.getPlayer(s).equip[sl])));
        const armorTargets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => Boolean(engine.getPlayer(s).equip.armor));
        if (equipTargets.length === 0) { next(); return; }
        const options = [
          { id: 'discard_eq', label: '弃置一名其他角色装备区 1 张牌' },
          ...(armorTargets.length > 0
            ? [{ id: 'steal_armor', label: '获得一名角色防具牌（本回合不能出【杀】）' }]
            : []),
          { id: 'skip', label: '不发动' },
        ];
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: '出牌阶段开始，是否发动【穆穆】？',
          canCancel: false,
          skillId: 'sp_mumu',
          skillName: '穆穆',
          options,
          resolve: (res) => {
            if (res.optionId === 'discard_eq') {
              const t = engine.getPlayer(equipTargets[0]);
              const sl = SLOTS.find((k) => Boolean(t.equip[k]))!;
              const eq = engine.removeEquipCard(t.seatIndex, sl);
              if (eq) {
                engine.discardCardsWithNotify(t.seatIndex, [eq]);
                engine.addLog('skill', `${player.name}发动【穆穆】，弃置了${t.name}的【${eq.name}】！`);
              }
            } else if (res.optionId === 'steal_armor' && armorTargets.length > 0) {
              const t = engine.getPlayer(armorTargets[0]);
              const armor = engine.removeEquipCard(t.seatIndex, 'armor');
              if (armor) {
                player.turnFlags.noStrikeThisTurn = true;
                engine.equipCard(player.seatIndex, armor);
                engine.addLog('skill', `${player.name}发动【穆穆】获得了${t.name}的【${armor.name}】，本回合不能出【杀】！`);
              }
            }
            next();
          },
        });
      },
    },
  },
];
