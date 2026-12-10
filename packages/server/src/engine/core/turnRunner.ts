import { createEmptyTurnFlags } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { resolveJudgeAreaPhase } from './delayJudgeResolver.js';
import { runSkillHookChain } from './hookRunner.js';

/**
 * 六阶段回合状态机（TurnRunner）：
 * prepare（准备）-> judge（判定）-> draw（摸牌）-> play（出牌）-> discard（弃牌）-> end（结束）-> 下一存活座位。
 */
export function startTurn(engine: GameEngine, seatIndex: number): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(seatIndex);
  if (!player || !player.alive) {
    advanceToNextTurn(engine);
    return;
  }

  // 翻面机制（如曹丕【放逐】）：背面朝上时翻回正面并跳过本回合
  if (player.flipped) {
    player.flipped = false;
    engine.currentSeat = seatIndex;
    engine.addLog('system', `${player.name}将武将牌翻回正面，跳过本回合！`);
    advanceToNextTurn(engine);
    return;
  }

  engine.currentSeat = seatIndex;
  engine.turnNumber += 1;
  engine.clearTableCards();
  engine.clearActionArrow();
  player.turnFlags = createEmptyTurnFlags();
  engine.phase = 'prepare';
  engine.addLog('system', `——— 第 ${engine.turnNumber} 回合：${player.name} ———`);

  runSkillHookChain(
    engine,
    player,
    (skill, next) => skill.hooks!.onPreparePhase!(engine, player, next),
    () => runJudgePhase(engine),
    { timingLabel: '准备阶段', match: (s) => Boolean(s.hooks?.onPreparePhase) },
  );
}

function runJudgePhase(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(engine.currentSeat);
  if (!player.alive) {
    advanceToNextTurn(engine);
    return;
  }
  engine.phase = 'judge';
  resolveJudgeAreaPhase(engine, () => runDrawPhase(engine));
}

function runDrawPhase(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(engine.currentSeat);
  if (!player.alive) {
    advanceToNextTurn(engine);
    return;
  }
  if (player.turnFlags.skipDrawPhase) {
    engine.addLog('info', `${player.name}跳过了摸牌阶段。`);
    enterPlayOrSkip(engine);
    return;
  }
  engine.phase = 'draw';
  const drawCtx = { count: 2 };
  const modeDrawMod = engine.mode.getDrawCountModifier?.(player.seatIndex, engine.turnNumber);
  if (modeDrawMod) {
    drawCtx.count = Math.max(0, drawCtx.count + modeDrawMod.delta);
    if (modeDrawMod.log) engine.addLog('system', modeDrawMod.log);
  }

  runSkillHookChain(
    engine,
    player,
    (skill, next) => skill.hooks!.onDrawPhase!(engine, player, drawCtx, next),
    () => {
      if (engine.phase === 'game_over' || !player.alive) {
        advanceToNextTurn(engine);
        return;
      }
      if (drawCtx.count > 0) {
        const drawn = engine.drawCards(player.seatIndex, drawCtx.count);
        engine.addLog('info', `${player.name}摸了 ${drawn.length} 张牌。`);
      }
      enterPlayOrSkip(engine);
    },
    { timingLabel: '摸牌阶段', match: (s) => Boolean(s.hooks?.onDrawPhase) },
  );
}

function enterPlayOrSkip(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(engine.currentSeat);
  if (!player.alive) {
    advanceToNextTurn(engine);
    return;
  }
  if (player.turnFlags.skipPlayPhase) {
    engine.addLog('info', `${player.name}跳过了出牌阶段。`);
    runDiscardPhase(engine);
    return;
  }
  engine.phase = 'play';
}

export function runDiscardPhase(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(engine.currentSeat);
  if (!player.alive) {
    advanceToNextTurn(engine);
    return;
  }
  engine.phase = 'discard';

  runSkillHookChain(
    engine,
    player,
    (skill, next) => skill.hooks!.onBeforeDiscardPhase!(engine, player, next),
    () => finishDiscardPhase(engine),
    { timingLabel: '弃牌阶段开始时', match: (s) => Boolean(s.hooks?.onBeforeDiscardPhase) },
  );
}

function finishDiscardPhase(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(engine.currentSeat);
  if (!player.alive) {
    advanceToNextTurn(engine);
    return;
  }

  if (player.turnFlags.skipDiscardPhase) {
    runEndPhase(engine);
    return;
  }

  const limit = engine.getHandLimit(player);
  const excess = player.hand.length - limit;
  if (excess <= 0) {
    runEndPhase(engine);
    return;
  }

  engine.setPending({
    type: 'discard_cards',
    targetSeat: player.seatIndex,
    prompt: `弃牌阶段：手牌上限为 ${limit}，请弃置 ${excess} 张手牌`,
    canCancel: false,
    minCount: excess,
    maxCount: excess,
    validHandCardIds: player.hand.map((c) => c.id),
    resolve: (payload) => {
      const ids =
        payload.handCardIds && payload.handCardIds.length === excess
          ? payload.handCardIds
          : player.hand.slice(0, excess).map((c) => c.id);
      const removed = engine.removeHandCards(player.seatIndex, ids);
      engine.deck.discard(removed);
      engine.addLog('info', `${player.name}弃置了 ${removed.length} 张手牌。`);
      runEndPhase(engine);
    },
  });
}

function runEndPhase(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  const player = engine.getPlayer(engine.currentSeat);
  if (!player.alive) {
    advanceToNextTurn(engine);
    return;
  }
  engine.phase = 'end';

  runSkillHookChain(
    engine,
    player,
    (skill, next) => skill.hooks!.onEndPhase!(engine, player, next),
    () => {
      if (engine.phase === 'game_over') return;
      player.lastTurnEndHp = player.hp;
      for (const p of engine.players) {
        for (const rs of p.activeSkills) {
          rs.disabledUntilEndOfTurn = false;
        }
      }
      advanceToNextTurn(engine);
    },
    { timingLabel: '结束阶段', match: (s) => Boolean(s.hooks?.onEndPhase) },
  );
}

export function advanceToNextTurn(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  while (engine.extraTurnQueue.length > 0) {
    const extraSeat = engine.extraTurnQueue.shift()!;
    if (engine.getPlayer(extraSeat)?.alive) {
      startTurn(engine, extraSeat);
      return;
    }
  }
  const nextSeats = engine.getOtherAliveSeats(engine.currentSeat);
  if (nextSeats.length === 0) {
    const current = engine.getPlayer(engine.currentSeat);
    if (current?.alive) {
      startTurn(engine, current.seatIndex);
    }
    return;
  }
  startTurn(engine, nextSeats[0]);
}
