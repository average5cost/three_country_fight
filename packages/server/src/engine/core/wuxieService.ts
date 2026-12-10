import type { CardKey } from '@sgs/shared';
import type { GameEngine } from './gameEngine.js';
import { runSkillHookChain } from './hookRunner.js';

/**
 * 【无懈可击】通用连锁询问流水线（WuxieService）：
 * 在普通锦囊与延时锦囊生效前，按顺时针询问持有【无懈可击】（或对应转化技）的角色是否响应；
 * 每次打出【无懈可击】翻转抵消状态，并递归开启反制【无懈可击】的询问（同时支持黄月英【集智】）。
 */
export function executeAskWuxie(
  engine: GameEngine,
  trickKey: CardKey,
  trickName: string,
  trickTargetSeat: number,
  onResolved: (nullified: boolean) => void,
): void {
  const askRound = (currentlyNullified: boolean, startSeat: number) => {
    if (engine.phase === 'game_over') {
      onResolved(currentlyNullified);
      return;
    }

    const seats = engine.getClockwiseAliveSeats(startSeat);
    let idx = 0;
    let askedOtherSeat = false;

    const askNext = () => {
      if (engine.phase === 'game_over') {
        onResolved(currentlyNullified);
        return;
      }
      if (idx >= seats.length) {
        if (!askedOtherSeat && engine.enableBlindDelay) {
          engine.requestBlindWait('请等待【无懈可击】响应...', () =>
            onResolved(currentlyNullified),
          );
          return;
        }
        onResolved(currentlyNullified);
        return;
      }
      const seat = seats[idx++];
      const responder = engine.getPlayer(seat);
      if (!responder.alive) {
        askNext();
        return;
      }

      const validHand = responder.hand.filter((c) => c.key === 'wuxie').map((c) => c.id);
      const conversions = engine.getUsableConversions(responder, 'ask_wuxie');
      if (validHand.length === 0 && conversions.length === 0) {
        askNext();
        return;
      }
      if (responder.seatIndex !== engine.currentSeat) {
        askedOtherSeat = true;
      }

      const targetName = engine.getPlayer(trickTargetSeat).name;
      const prompt = currentlyNullified
        ? `【${trickName}】（目标：${targetName}）已被【无懈可击】抵消，是否打出【无懈可击】反制？`
        : `【${trickName}】即将对 ${targetName} 生效，是否打出【无懈可击】抵消？`;

      engine.setPending({
        type: 'ask_wuxie',
        targetSeat: responder.seatIndex,
        prompt,
        canCancel: true,
        minCount: 1,
        maxCount: 1,
        validHandCardIds: validHand,
        convertSkills: conversions,
        wuxieMeta: { trickKey, trickTargetSeat, currentlyNullified },
        resolve: (payload) => {
          if (payload.cancel) {
            askNext();
            return;
          }
          const played = engine.consumeResponseCard(responder, payload, 'wuxie');
          if (!played) {
            askNext();
            return;
          }

          const nextNullified = !currentlyNullified;
          engine.recordTableCard(
            responder.seatIndex,
            played,
            nextNullified ? `抵消【${trickName}】` : `反制【无懈可击】`,
          );
          engine.deck.discard(played.sourceCards);
          engine.addLog(
            'action',
            `${responder.name}${played.skillName ? `发动【${played.skillName}】` : ''}使用了【无懈可击】${nextNullified ? `，抵消了【${trickName}】！` : '，反制了上一张【无懈可击】！'}`,
          );

          // 无懈可击属于非延时锦囊，支持触发黄月英【集智】等使用锦囊钩子
          runSkillHookChain(
            engine,
            responder,
            (skill, next) => skill.hooks!.onCardUsed!(engine, responder, played, next),
            () => askRound(nextNullified, responder.seatIndex),
            { timingLabel: '使用【无懈可击】时', match: (s) => Boolean(s.hooks?.onCardUsed) },
          );
        },
      });
    };

    askNext();
  };

  askRound(false, engine.currentSeat);
}
