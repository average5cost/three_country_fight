import type { MulliganView } from '@sgs/shared';
import type { ActionResult } from './actionExecutor.js';
import type { GameEngine } from './gameEngine.js';
import { startTurn } from './turnRunner.js';

export interface MulliganSeatState {
  remainingSwaps: number;
  confirmed: boolean;
}

export function initMulliganPhase(engine: GameEngine): void {
  const map = new Map<number, MulliganSeatState>();
  let anyHuman = false;

  for (const p of engine.players) {
    if (p.isAI) {
      map.set(p.seatIndex, { remainingSwaps: 0, confirmed: true });
    } else {
      anyHuman = true;
      map.set(p.seatIndex, { remainingSwaps: 2, confirmed: false });
    }
  }

  if (!anyHuman) {
    engine.mulliganState = null;
    startTurn(engine, engine.firstTurnSeat);
    return;
  }

  engine.mulliganState = map;
  engine.phase = 'mulligan';
  engine.addLog('system', '开局手气卡阶段：每位玩家拥有 2 次主动刷新初始手牌的机会。');
}

export function executeMulliganSwap(engine: GameEngine, seatIndex: number): ActionResult {
  if (engine.phase !== 'mulligan' || !engine.mulliganState) {
    return { ok: false, error: '当前不是开局换牌阶段' };
  }
  const state = engine.mulliganState.get(seatIndex);
  if (!state) return { ok: false, error: '无效座位' };
  if (state.confirmed) return { ok: false, error: '你已确认手牌，无法再换' };
  if (state.remainingSwaps <= 0) return { ok: false, error: '初始换牌次数已用完' };

  const player = engine.getPlayer(seatIndex);
  const oldHand = player.hand.splice(0, player.hand.length);
  const freshHand = engine.deck.returnAndRedraw(oldHand);
  player.hand.push(...freshHand);
  state.remainingSwaps -= 1;

  engine.addLog(
    'info',
    `${player.name}使用了手气卡，刷新了初始手牌（剩余 ${state.remainingSwaps} 次）。`,
  );
  engine.notifyStateChange();
  return { ok: true };
}

export function executeMulliganConfirm(engine: GameEngine, seatIndex: number): ActionResult {
  if (engine.phase !== 'mulligan' || !engine.mulliganState) {
    return { ok: false, error: '当前不是开局换牌阶段' };
  }
  const state = engine.mulliganState.get(seatIndex);
  if (!state) return { ok: false, error: '无效座位' };
  state.confirmed = true;

  const allConfirmed = Array.from(engine.mulliganState.values()).every((s) => s.confirmed);
  if (allConfirmed) {
    engine.mulliganState = null;
    startTurn(engine, engine.firstTurnSeat);
  }
  engine.notifyStateChange();
  return { ok: true };
}

export function buildMulliganView(engine: GameEngine, viewerSeat: number): MulliganView | null {
  if (engine.phase !== 'mulligan' || !engine.mulliganState) return null;
  const selfState = engine.mulliganState.get(viewerSeat);
  if (!selfState) return null;
  const waitingSeatsCount = Array.from(engine.mulliganState.values()).filter(
    (s) => !s.confirmed,
  ).length;
  return {
    remainingSwaps: selfState.remainingSwaps,
    confirmed: selfState.confirmed,
    waitingSeatsCount,
  };
}
