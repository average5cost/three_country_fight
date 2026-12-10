import type { ClientAction } from '@sgs/shared';
import type { GameEngine } from '../core/gameEngine.js';
import { decideBotPlay } from './botPlay.js';
import { decideBotResponse } from './botResponse.js';

/**
 * AI 控制器（BotController）：
 * 仅消费脱敏后的 ClientGameView 做出合法决策，严格遵守与真人玩家相同的视角与规则约束。
 */
export function decideBotAction(engine: GameEngine, seatIndex: number): ClientAction | null {
  if (engine.phase === 'game_over') return null;
  const view = engine.getViewForSeat(seatIndex);

  if (view.pending) {
    if (!view.pending.isForViewer) return null;
    return decideBotResponse(engine, seatIndex, view.pending);
  }

  if (view.legalPlay) {
    return decideBotPlay(engine, seatIndex, view.legalPlay);
  }

  return null;
}
