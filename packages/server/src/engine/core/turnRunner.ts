import { createEmptyTurnFlags } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { resolveJudgeAreaPhase } from './delayJudgeResolver.js';
import { runClockwiseSkillChain, runSkillHookChain } from './hookRunner.js';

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

  // 翻面机制（如曹丕【放逐】/界曹仁【据守】）：背面朝上时翻回正面，触发【解围】等翻回正面钩子后跳过本回合
  if (player.flipped) {
    player.flipped = false;
    engine.currentSeat = seatIndex;
    engine.addLog('system', `${player.name}将武将牌翻回正面，跳过本回合！`);
    runSkillHookChain(
      engine,
      player,
      (skill, next) => skill.hooks!.onFlipFaceUp!(engine, player, next),
      () => advanceToNextTurn(engine),
      { timingLabel: '翻回正面时', match: (s) => Boolean(s.hooks?.onFlipFaceUp) },
    );
    return;
  }

  engine.currentSeat = seatIndex;
  engine.turnNumber += 1;
  engine.guhuoUsedThisTurn = false;
  engine.shenxianUsedThisTurn = false;
  engine.clearTableCards();
  engine.clearActionArrow();
  for (const p of engine.players) {
    p.turnFlags.lockedByXiongluan = false;
    p.turnFlags.meibuDistanceOneSeats = [];
  }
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
  if ((player.marks['ju'] ?? 0) > 0) {
    drawCtx.count += 1;
    engine.addLog('skill', `${player.name}拥有「橘」标记，触发【怀橘】摸牌阶段额外 +1 牌！`);
  }
  const modeDrawMod = engine.mode.getDrawCountModifier?.(player.seatIndex, engine.turnNumber);
  if (modeDrawMod) {
    drawCtx.count = Math.max(0, drawCtx.count + modeDrawMod.delta);
    if (modeDrawMod.log) engine.addLog('system', modeDrawMod.log);
  }

  runClockwiseSkillChain(
    engine,
    player.seatIndex,
    (owner, skill, next) => {
      if (!skill.hooks?.onGlobalDrawPhaseStart || !owner.alive) {
        next();
        return;
      }
      skill.hooks.onGlobalDrawPhaseStart(engine, owner, player, drawCtx, next);
    },
    () => {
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
    },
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
  runSkillHookChain(
    engine,
    player,
    (skill, next) => skill.hooks!.onPlayPhaseStart!(engine, player, next),
    () => {
      if (engine.phase !== 'play' || !player.alive) return;
      runClockwiseSkillChain(
        engine,
        player.seatIndex,
        (owner, skill, next) => {
          if (!skill.hooks?.onGlobalPlayPhaseStart || !owner.alive) {
            next();
            return;
          }
          skill.hooks.onGlobalPlayPhaseStart(engine, owner, player, next);
        },
        () => {},
      );
    },
    { timingLabel: '出牌阶段开始时', match: (s) => Boolean(s.hooks?.onPlayPhaseStart) },
  );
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
  const hasYuhua = engine.getEnabledSkills(player).some((s) => s.meta.id === 'sp_yuhua');
  const countableHand = hasYuhua ? player.hand.filter((c) => c.type === 'basic') : player.hand;
  const excess = countableHand.length - limit;
  if (excess <= 0) {
    runEndPhase(engine);
    return;
  }

  engine.setPending({
    type: 'discard_cards',
    targetSeat: player.seatIndex,
    prompt: hasYuhua
      ? `弃牌阶段（羽化：锦囊与装备不计入手牌数）：需弃置 ${excess} 张基本牌`
      : `弃牌阶段：手牌上限为 ${limit}，请弃置 ${excess} 张手牌`,
    canCancel: false,
    minCount: excess,
    maxCount: excess,
    validHandCardIds: countableHand.map((c) => c.id),
    resolve: (payload) => {
      const ids =
        payload.handCardIds && payload.handCardIds.length === excess
          ? payload.handCardIds
          : countableHand.slice(0, excess).map((c) => c.id);
      const removed = engine.removeHandCards(player.seatIndex, ids);
      engine.discardCardsWithNotify(player.seatIndex, removed);
      engine.addLog('info', `${player.name}弃置了 ${removed.length} 张手牌。`);
      runClockwiseSkillChain(
        engine,
        player.seatIndex,
        (owner, skill, next) => {
          if (!skill.hooks?.onGlobalDiscardEnd || !owner.alive) {
            next();
            return;
          }
          skill.hooks.onGlobalDiscardEnd(engine, owner, player, removed, next);
        },
        () => runEndPhase(engine),
      );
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
      runClockwiseSkillChain(
        engine,
        player.seatIndex,
        (owner, skill, next) => {
          if (!skill.hooks?.onGlobalEndPhase || !owner.alive) {
            next();
            return;
          }
          skill.hooks.onGlobalEndPhase(engine, owner, player, next);
        },
        () => {
          if (engine.phase === 'game_over') return;
          player.lastTurnEndHp = player.hp;
          for (const p of engine.players) {
            p.activeSkills = p.activeSkills.filter((rs) => !rs.temporaryUntilEndOfTurn);
            for (const rs of p.activeSkills) {
              rs.disabledUntilEndOfTurn = false;
            }
          }
          advanceToNextTurn(engine);
        },
      );
    },
    { timingLabel: '结束阶段', match: (s) => Boolean(s.hooks?.onEndPhase) },
  );
}

export function advanceToNextTurn(engine: GameEngine): void {
  if (engine.phase === 'game_over') return;
  if (!engine.pendingRequest && engine.tuntianQueue.length > 0) {
    engine.flushTuntianQueue(() => advanceToNextTurn(engine));
    return;
  }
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
