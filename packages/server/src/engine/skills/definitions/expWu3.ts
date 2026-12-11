import type { SkillDefinition } from '../types.js';

export const EXP_WU3_SKILLS: SkillDefinition[] = [
  // ======================== 鲁肃：好施、缔盟 ========================
  {
    meta: {
      id: 'lin_haoshi',
      name: '好施',
      category: 'normal',
      desc: '摸牌阶段，你可以多摸 2 张牌，然后若你的手牌数大于 5，须将一半手牌（向下取整）交给手牌最少的一名其他角色。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        if (drawCtx.count <= 0) { next(); return; }
        engine.requestConfirmSkill(
          player.seatIndex,
          'lin_haoshi',
          '好施',
          '摸牌阶段，是否发动【好施】多摸 2 张牌（摸完后若超过 5 张须分一半给手牌最少者）？',
          (accepted) => {
            if (!accepted) { next(); return; }
            const total = drawCtx.count + 2;
            drawCtx.count = 0;
            engine.drawCards(player.seatIndex, total);
            engine.addLog('skill', `${player.name}发动【好施】，共摸了 ${total} 张牌！`);
            const others = engine.getOtherAliveSeats(player.seatIndex);
            if (player.hand.length <= 5 || others.length === 0) { next(); return; }
            const giveCount = Math.floor(player.hand.length / 2);
            const minHand = Math.min(...others.map((s) => engine.getPlayer(s).hand.length));
            const leastSeat = others.find((s) => engine.getPlayer(s).hand.length === minHand)!;
            const receiver = engine.getPlayer(leastSeat);
            engine.setPending({
              type: 'discard_cards',
              targetSeat: player.seatIndex,
              prompt: `【好施】：当前手牌 ${player.hand.length} 张，请选择 ${giveCount} 张交给手牌最少的 ${receiver.name}`,
              canCancel: false,
              minCount: giveCount,
              maxCount: giveCount,
              validHandCardIds: player.hand.map((c) => c.id),
              resolve: (res) => {
                const ids =
                  res.handCardIds && res.handCardIds.length === giveCount
                    ? res.handCardIds
                    : player.hand.slice(0, giveCount).map((c) => c.id);
                const given = engine.removeHandCards(player.seatIndex, ids);
                receiver.hand.push(...given);
                engine.recordActionArrow(player.seatIndex, [leastSeat], '好施', 'skill');
                engine.addLog('skill', `${player.name}【好施】将 ${given.length} 张手牌交给了${receiver.name}！`);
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
      id: 'lin_dimeng',
      name: '缔盟',
      category: 'normal',
      desc: '出牌阶段限一次，选择两名其他角色并弃置 X 张牌（X 为两人手牌数之差），令该两名角色交换手牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['lin_dimeng']) return null;
        const others = engine.getOtherAliveSeats(player.seatIndex);
        if (others.length < 2) return null;
        const myCards = player.hand.length;
        const hasPair = others.some((a, i) =>
          others.slice(i + 1).some((b) => Math.abs(engine.getPlayer(a).hand.length - engine.getPlayer(b).hand.length) <= myCards),
        );
        if (!hasPair) return null;
        return {
          skillId: 'lin_dimeng',
          skillName: '缔盟',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '出牌阶段限一次：选择两名其他角色并弃置手牌差张牌，令其互换手牌',
        };
      },
      execute(engine, player, _payload, done) {
        const others = engine.getOtherAliveSeats(player.seatIndex);
        const pairs: Array<{ id: string; label: string; a: number; b: number; diff: number }> = [];
        for (let i = 0; i < others.length; i++) {
          for (let j = i + 1; j < others.length; j++) {
            const pA = engine.getPlayer(others[i]);
            const pB = engine.getPlayer(others[j]);
            const diff = Math.abs(pA.hand.length - pB.hand.length);
            if (diff <= player.hand.length) {
              pairs.push({
                id: `${pA.seatIndex}_${pB.seatIndex}`,
                label: `${pA.name}(${pA.hand.length}牌) ⇄ ${pB.name}(${pB.hand.length}牌)（需弃 ${diff} 牌）`,
                a: pA.seatIndex,
                b: pB.seatIndex,
                diff,
              });
            }
          }
        }
        if (pairs.length === 0) { done(); return; }
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: '【缔盟】：请选择要交换手牌的两名角色',
          canCancel: false,
          skillId: 'lin_dimeng',
          skillName: '缔盟',
          options: [...pairs.slice(0, 8).map((p) => ({ id: p.id, label: p.label })), { id: 'cancel', label: '取消' }],
          resolve: (res) => {
            const chosen = pairs.find((p) => p.id === res.optionId);
            if (!chosen) { done(); return; }
            player.turnFlags.usedSkills['lin_dimeng'] = true;
            const doSwap = () => {
              const pA = engine.getPlayer(chosen.a);
              const pB = engine.getPlayer(chosen.b);
              const tmp = pA.hand;
              pA.hand = pB.hand;
              pB.hand = tmp;
              engine.recordActionArrow(player.seatIndex, [chosen.a, chosen.b], '缔盟', 'skill');
              engine.addLog('skill', `${player.name}发动【缔盟】，令${pA.name}与${pB.name}交换了全部手牌！`);
              done();
            };
            if (chosen.diff === 0) { doSwap(); return; }
            engine.setPending({
              type: 'discard_cards',
              targetSeat: player.seatIndex,
              prompt: `【缔盟】：请弃置 ${chosen.diff} 张手牌以完成交换`,
              canCancel: false,
              minCount: chosen.diff,
              maxCount: chosen.diff,
              validHandCardIds: player.hand.map((c) => c.id),
              resolve: (dRes) => {
                const ids = dRes.handCardIds?.length === chosen.diff ? dRes.handCardIds : player.hand.slice(0, chosen.diff).map((c) => c.id);
                const dropped = engine.removeHandCards(player.seatIndex, ids);
                engine.discardCardsWithNotify(player.seatIndex, dropped);
                doSwap();
              },
            });
          },
        });
      },
    },
  },
];
