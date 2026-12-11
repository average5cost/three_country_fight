import type { EquipSlot } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'horsePlus', 'horseMinus'];

export const EXP_WEI2_SKILLS: SkillDefinition[] = [
  // ======================== 界曹仁：据守、解围 ========================
  {
    meta: {
      id: 'jx_jushou',
      name: '据守',
      category: 'normal',
      desc: '结束阶段，你可以翻面并摸 4 张牌，然后选择一张手牌：若为装备牌则直接使用之，否则弃置之。',
    },
    hooks: {
      onEndPhase(engine, player, next) {
        engine.requestConfirmSkill(
          player.seatIndex,
          'jx_jushou',
          '据守',
          '结束阶段，是否发动【据守】翻面并摸 4 张牌，随后弃置 1 张手牌（若为装备牌则直接装备）？',
          (accepted) => {
            if (!accepted) { next(); return; }
            engine.flipPlayer(player.seatIndex);
            engine.drawCards(player.seatIndex, 4);
            if (player.hand.length === 0) { next(); return; }
            engine.setPending({
              type: 'discard_cards',
              targetSeat: player.seatIndex,
              prompt: '【据守】：选择 1 张手牌（装备牌将直接使用，其余弃置）',
              canCancel: false,
              minCount: 1,
              maxCount: 1,
              validHandCardIds: player.hand.map((c) => c.id),
              resolve: (res) => {
                const cid = res.handCardIds?.[0] ?? player.hand[0].id;
                const [picked] = engine.removeHandCards(player.seatIndex, [cid]);
                if (picked) {
                  if (picked.type === 'equip' && picked.slot && !player.abolishedEquip) {
                    engine.equipCard(player.seatIndex, picked);
                  } else {
                    engine.discardCardsWithNotify(player.seatIndex, [picked]);
                    engine.addLog('skill', `${player.name}【据守】弃置了【${picked.name}】。`);
                  }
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
      id: 'jx_jiewei',
      name: '解围',
      category: 'normal',
      desc: '你可以将装备区里的牌当【无懈可击】使用；当你翻回正面时，可弃置一张手牌并移动场上的一张装备或判定牌。',
    },
    conversions: [
      {
        asCardKey: 'wuxie',
        contexts: ['ask_wuxie'],
        allowEquip: true,
        cardFilter: (_engine, player, card) => !player.hand.some((h) => h.id === card.id),
        hint: '选择装备区里的 1 张牌当【无懈可击】使用',
      },
    ],
    hooks: {
      onFlipFaceUp(engine, player, next) {
        if (player.hand.length === 0) { next(); return; }
        const movable = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => {
            const p = engine.getPlayer(s);
            return SLOTS.some((sl) => Boolean(p.equip[sl])) || p.judgeArea.length > 0;
          });
        if (movable.length === 0) { next(); return; }
        engine.requestConfirmSkill(
          player.seatIndex,
          'jx_jiewei',
          '解围',
          '武将牌翻回正面！是否发动【解围】弃置 1 张手牌，将一名其他角色的装备/判定牌转移到己方或另一目标？',
          (accepted) => {
            if (!accepted || player.hand.length === 0) { next(); return; }
            const dropped = engine.removeHandCards(player.seatIndex, [player.hand[0].id]);
            engine.discardCardsWithNotify(player.seatIndex, dropped);
            const fromSeat = movable[0];
            const from = engine.getPlayer(fromSeat);
            const slot = SLOTS.find((sl) => Boolean(from.equip[sl]));
            if (slot) {
              const eq = engine.removeEquipCard(fromSeat, slot);
              if (eq) {
                engine.equipCard(player.seatIndex, eq);
                engine.addLog('skill', `${player.name}发动【解围】，将${from.name}的【${eq.name}】移入己方装备区！`);
              }
            } else if (from.judgeArea.length > 0) {
              const trick = from.judgeArea.pop()!;
              const destSeat = engine.getOtherAliveSeats(fromSeat)[0] ?? player.seatIndex;
              engine.getPlayer(destSeat).judgeArea.push(trick);
              engine.addLog('skill', `${player.name}发动【解围】，移动了${from.name}判定区的【${trick.name}】！`);
            }
            next();
          },
        );
      },
    },
  },
];
