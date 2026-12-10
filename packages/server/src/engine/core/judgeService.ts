import { formatRank, SUIT_SYMBOL, type Card } from '@sgs/shared';
import type { JudgeResult } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { runClockwiseSkillChain, runSkillHookChain } from './hookRunner.js';

/**
 * 通用判定流水线（JudgeService）：
 * 翻牌 -> 顺时针询问改判（如司马懿【鬼才】）-> 判定生效 -> 判定后钩子（如郭嘉【天妒】）-> 结算回调（如【洛神】）-> 未被拿走则弃置。
 */
export function executeJudge(
  engine: GameEngine,
  judgedSeat: number,
  reason: string,
  onComplete: (result: JudgeResult) => void,
): void {
  const judgedPlayer = engine.getPlayer(judgedSeat);
  const initialCard = engine.deck.drawOne(() => {
    engine.addLog('system', '牌堆已空，已将弃牌堆重新洗牌！');
  });

  if (!initialCard) {
    engine.addLog('system', `牌堆与弃牌堆均为空，【${reason}】判定无法继续。`);
    return;
  }

  let currentCard: Card = initialCard;
  engine.deck.putToResolving([currentCard]);
  engine.recordTableCard(
    judgedSeat,
    {
      asCardKey: currentCard.key,
      asCardName: currentCard.name,
      sourceCards: [currentCard],
      effectiveSuit: currentCard.suit,
      effectiveColor: currentCard.color,
      nature: currentCard.nature ?? 'normal',
    },
    `${reason}判定牌`,
  );
  const initialText = `${SUIT_SYMBOL[currentCard.suit]}${formatRank(currentCard.rank)}【${currentCard.name}】`;
  engine.addLog('judge', `${judgedPlayer.name}进行【${reason}】判定，翻出 ${initialText}。`);

  runClockwiseSkillChain(
    engine,
    engine.currentSeat,
    (owner, skill, next) => {
      if (!skill.hooks?.onModifyJudge || !owner.alive) {
        next();
        return;
      }
      skill.hooks.onModifyJudge(
        engine,
        owner,
        judgedSeat,
        currentCard,
        (handCardId) => {
          const removed = engine.removeHandCards(owner.seatIndex, [handCardId]);
          if (removed.length === 1) {
            const replacement = removed[0];
            const prevId = currentCard.id;
            engine.deck.flushResolvingToDiscard([prevId]);
            currentCard = replacement;
            engine.deck.putToResolving([currentCard]);
            const repText = `${SUIT_SYMBOL[currentCard.suit]}${formatRank(currentCard.rank)}【${currentCard.name}】`;
            engine.addLog('skill', `${owner.name}发动【${skill.meta.name}】，打出 ${repText} 代替了判定牌！`);
          }
          next();
        },
        next,
      );
    },
    () => {
      const result: JudgeResult = {
        card: currentCard,
        suit: currentCard.suit,
        color: currentCard.color,
        rank: currentCard.rank,
      };
      const finalId = currentCard.id;

      runSkillHookChain(
        engine,
        judgedPlayer,
        (skill, next) => skill.hooks!.onAfterJudge!(engine, judgedPlayer, result, next),
        () => {
          runClockwiseSkillChain(
            engine,
            engine.currentSeat,
            (owner, skill, next) => {
              if (!skill.hooks?.onGlobalJudgeResolved || !owner.alive) {
                next();
                return;
              }
              skill.hooks.onGlobalJudgeResolved(engine, owner, judgedPlayer, result, next);
            },
            () => {
              onComplete(result);
              // 若未被【天妒】或【洛神】等技能拿走，则自动移入弃牌堆，保证卡牌守恒
              engine.deck.flushResolvingToDiscard([finalId]);
            },
          );
        },
        { timingLabel: '判定牌生效后', match: (s) => Boolean(s.hooks?.onAfterJudge) },
      );
    },
  );
}
