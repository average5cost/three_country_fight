import type { SkillDefinition } from '../types.js';

export const EXP_WU2_SKILLS: SkillDefinition[] = [
  // ======================== 张昭张纮：直谏、固政 ========================
  {
    meta: {
      id: 'shan_zhijian',
      name: '直谏',
      category: 'normal',
      desc: '出牌阶段，你可以将手牌中的一张装备牌置入一名其他角色对应的空装备栏，然后摸一张牌。',
    },
    active: {
      getUsage(engine, player) {
        const equipHand = player.hand.filter((c) => c.type === 'equip' && c.slot);
        if (equipHand.length === 0) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => {
            const t = engine.getPlayer(s);
            return !t.abolishedEquip && equipHand.some((c) => c.slot && !t.equip[c.slot]);
          });
        if (targets.length === 0) return null;
        return {
          skillId: 'shan_zhijian',
          skillName: '直谏',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: equipHand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '选择 1 张手牌装备置于一名其他角色的空装备栏，并摸 1 张牌',
        };
      },
      execute(engine, player, payload, done) {
        const card = player.hand.find((c) => c.id === payload.handCardIds[0]);
        const seat = payload.targetSeat ?? engine.getOtherAliveSeats(player.seatIndex)[0];
        if (!card?.slot || seat === undefined) { done(); return; }
        const target = engine.getPlayer(seat);
        if (!target.alive || target.abolishedEquip || target.equip[card.slot]) { done(); return; }
        engine.removeHandCards(player.seatIndex, [card.id]);
        engine.equipCard(seat, card);
        engine.recordActionArrow(player.seatIndex, [seat], '直谏', 'skill');
        engine.drawCards(player.seatIndex, 1);
        engine.addLog('skill', `${player.name}发动【直谏】，将【${card.name}】交给${target.name}装备并摸了 1 张牌！`);
        done();
      },
    },
  },
  {
    meta: {
      id: 'shan_guzheng',
      name: '固政',
      category: 'normal',
      desc: '其他角色的弃牌阶段结束时，你可以将其中一张其弃置的牌交还给该角色，然后你获得其余在此阶段弃置的牌。',
    },
    hooks: {
      onGlobalDiscardEnd(engine, owner, actor, discarded, next) {
        if (owner.seatIndex === actor.seatIndex || !actor.alive || discarded.length === 0) {
          next();
          return;
        }
        const availIds = discarded.map((c) => c.id).filter((id) => engine.deck.canClaimCards([id]));
        if (availIds.length === 0) { next(); return; }
        engine.requestConfirmSkill(
          owner.seatIndex,
          'shan_guzheng',
          '固政',
          `${actor.name}弃牌阶段弃置了 ${availIds.length} 张牌，是否发动【固政】返还 1 张并获得其余 ${availIds.length - 1} 张？`,
          (accepted) => {
            if (!accepted) { next(); return; }
            const claimed = engine.deck.claimCards(availIds);
            if (claimed.length > 0) {
              const returned = claimed.shift()!;
              actor.hand.push(returned);
              if (claimed.length > 0) owner.hand.push(...claimed);
              engine.recordActionArrow(owner.seatIndex, [actor.seatIndex], '固政', 'skill');
              engine.addLog(
                'skill',
                `${owner.name}发动【固政】，返还${actor.name}【${returned.name}】，自己收入 ${claimed.length} 张弃牌！`,
              );
            }
            next();
          },
        );
      },
    },
  },
];
