import { formatRank } from '@sgs/shared';
import type { GameEngine } from './gameEngine.js';

/**
 * 判定阶段延时锦囊结算器（后进先出 LIFO）：
 * 依次结算判定区内的【乐不思蜀】【兵粮寸断】【闪电】，全程接入通用 JudgeService（支持鬼才改判与天妒拿牌）。
 */
export function resolveJudgeAreaPhase(engine: GameEngine, onDone: () => void): void {
  const player = engine.getPlayer(engine.currentSeat);
  const processedIds = new Set<string>();

  const stepNext = () => {
    if (engine.phase === 'game_over' || !player.alive) {
      onDone();
      return;
    }

    let targetIdx = -1;
    for (let i = player.judgeArea.length - 1; i >= 0; i--) {
      if (!processedIds.has(player.judgeArea[i].id)) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx === -1) {
      onDone();
      return;
    }

    const [trickCard] = player.judgeArea.splice(targetIdx, 1);
    const effectiveKey =
      trickCard.subType === 'trick_delay'
        ? trickCard.key
        : trickCard.suit === 'diamond'
          ? 'lebusishu'
          : 'bingliang';
    const effectiveName =
      effectiveKey === 'lebusishu'
        ? '乐不思蜀'
        : effectiveKey === 'bingliang'
          ? '兵粮寸断'
          : trickCard.name;
    processedIds.add(trickCard.id);
    engine.deck.putToResolving([trickCard]);
    engine.clearTableCards();
    engine.recordTableCard(
      player.seatIndex,
      {
        asCardKey: effectiveKey,
        asCardName: effectiveName,
        sourceCards: [trickCard],
        effectiveSuit: trickCard.suit,
        effectiveColor: trickCard.color,
        nature: trickCard.nature ?? 'normal',
      },
      '判定阶段生效中',
    );

    const passShandianClockwise = () => {
      const nextSeat = engine
        .getOtherAliveSeats(player.seatIndex)
        .find((s) => !engine.getPlayer(s).judgeArea.some((c) => c.key === 'shandian'));
      if (nextSeat !== undefined) {
        engine.deck.claimCards([trickCard.id]);
        engine.getPlayer(nextSeat).judgeArea.push(trickCard);
        engine.addLog('judge', `【闪电】未生效，顺时针移动至${engine.getPlayer(nextSeat).name}的判定区。`);
      } else if (player.alive && !player.judgeArea.some((c) => c.key === 'shandian')) {
        engine.deck.claimCards([trickCard.id]);
        player.judgeArea.push(trickCard);
        engine.addLog('judge', `【闪电】未生效，继续留在${player.name}的判定区。`);
      } else {
        engine.deck.flushResolvingToDiscard([trickCard.id]);
      }
    };

    engine.askWuxie(effectiveKey, effectiveName, player.seatIndex, (nullified) => {
      if (nullified) {
        engine.addLog('judge', `【${effectiveName}】被【无懈可击】抵消，跳过判定！`);
        if (effectiveKey === 'shandian') {
          passShandianClockwise();
        } else {
          engine.deck.flushResolvingToDiscard([trickCard.id]);
        }
        stepNext();
        return;
      }

      engine.runJudge(player.seatIndex, effectiveName, (result) => {
        if (effectiveKey === 'lebusishu') {
          if (result.suit !== 'heart') {
            player.turnFlags.skipPlayPhase = true;
            engine.addLog('judge', `【乐不思蜀】判定非红桃生效！${player.name}将跳过本回合出牌阶段！`);
          } else {
            engine.addLog('judge', `【乐不思蜀】判定为红桃，未生效。`);
          }
          engine.deck.flushResolvingToDiscard([trickCard.id]);
          stepNext();
          return;
        }

        if (effectiveKey === 'bingliang') {
          if (result.suit !== 'club') {
            player.turnFlags.skipDrawPhase = true;
            engine.addLog('judge', `【兵粮寸断】判定非梅花生效！${player.name}将跳过本回合摸牌阶段！`);
          } else {
            engine.addLog('judge', `【兵粮寸断】判定为梅花，未生效。`);
          }
          engine.deck.flushResolvingToDiscard([trickCard.id]);
          stepNext();
          return;
        }

        if (effectiveKey === 'shandian') {
          const hit = result.suit === 'spade' && result.rank >= 2 && result.rank <= 9;
          if (hit) {
            engine.addLog(
              'damage',
              `轰隆！【闪电】判定为 ♠${formatRank(result.rank)}，劈中${player.name}，造成 3 点雷电伤害！`,
            );
            engine.applyDamage(player.seatIndex, null, 3, [trickCard], 'thunder', 'shandian', () => {
              engine.deck.flushResolvingToDiscard([trickCard.id]);
              stepNext();
            });
            return;
          }
          passShandianClockwise();
          stepNext();
          return;
        }

        engine.deck.flushResolvingToDiscard([trickCard.id]);
        stepNext();
      });
    });
  };

  stepNext();
}
