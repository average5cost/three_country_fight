import type { EquipSlot } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'horsePlus', 'horseMinus'];

export const EXP_QUN2_SKILLS: SkillDefinition[] = [
  // ======================== 张绣：雄乱（限定技）、从谏 ========================
  {
    meta: {
      id: 'lei_xiongluan',
      name: '雄乱',
      category: 'limited',
      desc: '限定技，出牌阶段，你可废除你的装备区和判定区并指定一名其他角色：本回合你对其用牌无距离和次数限制，且其不能使用或打出手牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.usedLimitedSkills.has('lei_xiongluan')) return null;
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        if (targets.length === 0) return null;
        return {
          skillId: 'lei_xiongluan',
          skillName: '雄乱',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '限定技：废除装备区与判定区，封锁目标手牌且本回合对其无距无限次',
        };
      },
      execute(engine, player, payload, done) {
        const seat = payload.targetSeat ?? engine.getOtherAliveSeats(player.seatIndex)[0];
        if (seat === undefined) { done(); return; }
        player.usedLimitedSkills.add('lei_xiongluan');
        player.abolishedEquip = true;
        player.abolishedJudge = true;
        for (const sl of SLOTS) {
          const eq = engine.removeEquipCard(player.seatIndex, sl);
          if (eq) engine.deck.discard([eq]);
        }
        if (player.judgeArea.length > 0) {
          engine.deck.discard(player.judgeArea.splice(0, player.judgeArea.length));
        }
        const target = engine.getPlayer(seat);
        player.turnFlags.xiongluanTargetSeat = seat;
        target.turnFlags.lockedByXiongluan = true;
        engine.recordActionArrow(player.seatIndex, [seat], '雄乱', 'skill');
        engine.addLog('skill', `${player.name}发动限定技【雄乱】，废除装备区与判定区并封锁了${target.name}的手牌！`);
        done();
      },
    },
  },
  {
    meta: {
      id: 'lei_congjian',
      name: '从谏',
      category: 'normal',
      desc: '当你成为多目标锦囊牌的目标时，你可以交给另一名目标角色一张牌，然后摸一张牌（若给出装备牌则摸两张）。',
    },
    hooks: {
      onBecomingMultiTrickTarget(engine, target, allTargetSeats, _cardUse, next) {
        const otherTargets = allTargetSeats.filter((s) => s !== target.seatIndex && engine.getPlayer(s).alive);
        if (target.hand.length === 0 || otherTargets.length === 0) { next(); return; }
        const ally = otherTargets.find((s) => engine.mode.areAllies(target, engine.getPlayer(s))) ?? otherTargets[0];
        const receiver = engine.getPlayer(ally);
        engine.requestConfirmSkill(
          target.seatIndex,
          'lei_congjian',
          '从谏',
          `成为多目标锦囊目标！是否发动【从谏】交给${receiver.name} 1 张手牌，然后摸 1 牌（给装备摸 2 牌）？`,
          (accepted) => {
            if (!accepted || target.hand.length === 0) { next(); return; }
            engine.setPending({
              type: 'discard_cards',
              targetSeat: target.seatIndex,
              prompt: `【从谏】：选择 1 张手牌交给 ${receiver.name}（装备牌可摸 2 张）`,
              canCancel: false,
              minCount: 1,
              maxCount: 1,
              validHandCardIds: target.hand.map((c) => c.id),
              resolve: (res) => {
                const cid = res.handCardIds?.[0] ?? target.hand[0].id;
                const [card] = engine.removeHandCards(target.seatIndex, [cid]);
                if (card) {
                  receiver.hand.push(card);
                  const drawN = card.type === 'equip' ? 2 : 1;
                  engine.drawCards(target.seatIndex, drawN);
                  engine.recordActionArrow(target.seatIndex, [ally], '从谏', 'skill');
                  engine.addLog('skill', `${target.name}发动【从谏】，交给${receiver.name} 1 牌并摸了 ${drawN} 张牌！`);
                }
                next();
              },
            });
          },
        );
      },
    },
  },
];
