import { SUIT_NAME } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const EXP_QUN1_SKILLS: SkillDefinition[] = [
  // ======================== 许攸：成略（转换技）、恃才、寸目（锁定技） ========================
  {
    meta: {
      id: 'yin_chenglue',
      name: '成略',
      category: 'normal',
      desc: '转换技，出牌阶段限一次：阳，摸 1 张牌并弃置 2 张手牌；阴，摸 2 张牌并弃置 1 张手牌；本回合你使用与弃置牌同花色的牌无距离和次数限制。',
    },
    active: {
      getUsage(_engine, player) {
        if (player.turnFlags.usedSkills['yin_chenglue']) return null;
        const isYin = (player.marks['chenglue_yin'] ?? 0) === 1;
        return {
          skillId: 'yin_chenglue',
          skillName: '成略',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: isYin
            ? '成略（阴）：摸 2 张牌，弃 1 张手牌，本回合该花色无距无限次'
            : '成略（阳）：摸 1 张牌，弃 2 张手牌，本回合这些花色无距无限次',
        };
      },
      execute(engine, player, _payload, done) {
        player.turnFlags.usedSkills['yin_chenglue'] = true;
        const isYin = (player.marks['chenglue_yin'] ?? 0) === 1;
        player.marks['chenglue_yin'] = isYin ? 0 : 1;
        const drawN = isYin ? 2 : 1;
        const dropN = isYin ? 1 : 2;
        engine.drawCards(player.seatIndex, drawN);
        const actualDrop = Math.min(dropN, player.hand.length);
        if (actualDrop <= 0) { done(); return; }
        engine.setPending({
          type: 'discard_cards',
          targetSeat: player.seatIndex,
          prompt: `【成略（${isYin ? '阴' : '阳'}）】：请弃置 ${actualDrop} 张手牌，本回合这些花色无距离与次数限制`,
          canCancel: false,
          minCount: actualDrop,
          maxCount: actualDrop,
          validHandCardIds: player.hand.map((c) => c.id),
          resolve: (res) => {
            const ids =
              res.handCardIds && res.handCardIds.length === actualDrop
                ? res.handCardIds
                : player.hand.slice(0, actualDrop).map((c) => c.id);
            const dropped = engine.removeHandCards(player.seatIndex, ids);
            engine.discardCardsWithNotify(player.seatIndex, dropped);
            const suits = dropped.map((c) => c.suit);
            for (const s of suits) {
              if (!player.turnFlags.unlimitedSuits.includes(s)) {
                player.turnFlags.unlimitedSuits.push(s);
              }
            }
            const label = [...new Set(suits)].map((s) => SUIT_NAME[s]).join('、');
            engine.addLog('skill', `${player.name}发动【成略（${isYin ? '阴' : '阳'}）】，本回合${label}牌无距无限次！`);
            done();
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'yin_shicai',
      name: '恃才',
      category: 'normal',
      desc: '当你使用牌结算结束后，若此牌类型与你本回合之前使用的牌均不同，你可将此牌置于牌堆顶并摸 1 张牌。',
    },
    hooks: {
      onCardResolved(engine, player, cardUse, next) {
        const defType = engine.getCardDef(cardUse.asCardKey).type;
        const ids = cardUse.sourceCards.map((c) => c.id);
        if (
          player.turnFlags.usedCardTypes.includes(defType) ||
          ids.length === 0 ||
          !engine.deck.canClaimCards(ids)
        ) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'yin_shicai',
          '恃才',
          `本回合首次使用该类型牌【${cardUse.asCardName}】，是否发动【恃才】将其置于牌堆顶并从牌堆底摸 1 张牌？`,
          (accepted) => {
            if (accepted) {
              const claimed = engine.deck.claimCards(ids);
              if (claimed.length > 0) {
                engine.deck.putToTop(claimed);
                engine.drawCards(player.seatIndex, 1);
                engine.addLog('skill', `${player.name}发动【恃才】，将【${cardUse.asCardName}】置于牌堆顶并摸了 1 张牌！`);
              }
            }
            next();
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'yin_cunmu',
      name: '寸目',
      category: 'compulsory',
      desc: '锁定技，当你摸牌时，改为从牌堆底摸牌。',
    },
  },
];
