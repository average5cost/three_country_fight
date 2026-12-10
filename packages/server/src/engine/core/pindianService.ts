import { formatRank, SUIT_SYMBOL } from '@sgs/shared';
import type { PindianResult } from './types.js';
import type { GameEngine } from './gameEngine.js';

/**
 * 通用拼点流水线（PindianService）：
 * 发起方暗选一张手牌 -> 目标方暗选一张手牌 -> 同时亮出并比较数值点数 rank（1..13，同点发起方输）-> 双方拼点牌置入弃牌堆。
 */
export function executePindian(
  engine: GameEngine,
  initiatorSeat: number,
  targetSeat: number,
  onComplete: (result: PindianResult | null) => void,
): void {
  const initiator = engine.getPlayer(initiatorSeat);
  const target = engine.getPlayer(targetSeat);

  if (!initiator.alive || !target.alive || initiator.hand.length === 0 || target.hand.length === 0) {
    onComplete(null);
    return;
  }

  engine.addLog('action', `${initiator.name}向${target.name}发起拼点！`);

  engine.setPending({
    type: 'pindian_choose',
    targetSeat: initiator.seatIndex,
    prompt: `拼点：请暗选一张手牌与 ${target.name} 拼点（点数较大者胜，平局发起方负）`,
    canCancel: false,
    minCount: 1,
    maxCount: 1,
    validHandCardIds: initiator.hand.map((c) => c.id),
    resolve: (resA) => {
      const cardIdA = resA.handCardIds?.[0] ?? initiator.hand[0]?.id;
      if (!cardIdA || target.hand.length === 0) {
        onComplete(null);
        return;
      }

      engine.setPending({
        type: 'pindian_choose',
        targetSeat: target.seatIndex,
        prompt: `拼点：${initiator.name}已扣置拼点牌，请暗选一张手牌应战`,
        canCancel: false,
        minCount: 1,
        maxCount: 1,
        validHandCardIds: target.hand.map((c) => c.id),
        resolve: (resB) => {
          const cardIdB = resB.handCardIds?.[0] ?? target.hand[0]?.id;
          if (!cardIdB) {
            onComplete(null);
            return;
          }

          const [cardA] = engine.removeHandCards(initiator.seatIndex, [cardIdA]);
          const [cardB] = engine.removeHandCards(target.seatIndex, [cardIdB]);
          if (!cardA || !cardB) {
            if (cardA) engine.deck.discard([cardA]);
            if (cardB) engine.deck.discard([cardB]);
            onComplete(null);
            return;
          }

          const initiatorWon = cardA.rank > cardB.rank;
          const textA = `${SUIT_SYMBOL[cardA.suit]}${formatRank(cardA.rank)}【${cardA.name}】`;
          const textB = `${SUIT_SYMBOL[cardB.suit]}${formatRank(cardB.rank)}【${cardB.name}】`;

          engine.deck.discard([cardA, cardB]);
          engine.addLog(
            'action',
            `拼点亮牌：${initiator.name} ${textA} vs ${target.name} ${textB}，${initiatorWon ? `${initiator.name}拼点赢！` : `${initiator.name}拼点没赢。`}`,
          );

          onComplete({
            initiatorSeat,
            targetSeat,
            initiatorCard: cardA,
            targetCard: cardB,
            initiatorWon,
          });
        },
      });
    },
  });
}
