import type { CardUse, ClientAction } from '@sgs/shared';
import type { PlayerState } from './types.js';
import type { GameEngine } from './gameEngine.js';
import { runSkillHookChain } from './hookRunner.js';
import { executeMulliganConfirm, executeMulliganSwap } from './mulliganService.js';
import { advanceToNextTurn, runDiscardPhase } from './turnRunner.js';

function advanceIfCurrentDead(engine: GameEngine): void {
  if (
    engine.phase === 'play' &&
    !engine.pendingRequest &&
    !engine.getPlayer(engine.currentSeat)?.alive
  ) {
    advanceToNextTurn(engine);
    return;
  }
  if (!engine.pendingRequest && engine.tuntianQueue.length > 0) {
    engine.flushTuntianQueue();
  }
}

export type ActionResult = { ok: true } | { ok: false; error: string };

function executeCardUse(
  engine: GameEngine,
  player: PlayerState,
  cardUse: CardUse,
  targetSeat: number | undefined,
): ActionResult {
  const handler = engine.cardRegistry.get(cardUse.asCardKey);
  if (!handler) return { ok: false, error: '未知卡牌类型' };
  if (!handler.canUse(engine, player, cardUse)) {
    return { ok: false, error: `当前无法使用【${cardUse.asCardName}】` };
  }

  let resolvedTarget = targetSeat;
  if (handler.needsTarget) {
    const validTargets = handler.getValidTargets(engine, player, cardUse);
    if (validTargets.length === 0) {
      return { ok: false, error: `【${cardUse.asCardName}】没有合法目标` };
    }
    if (resolvedTarget === undefined) {
      resolvedTarget = validTargets[0];
    } else if (!validTargets.includes(resolvedTarget)) {
      return { ok: false, error: '所选目标不在合法范围内' };
    }
  }

  // 先将实体来源牌从手牌/装备移出并送入结算区
  const sourceIds = cardUse.sourceCards.map((c) => c.id);
  for (const src of cardUse.sourceCards) {
    if (player.hand.some((h) => h.id === src.id)) {
      engine.removeHandCards(player.seatIndex, [src.id]);
    } else if (src.slot && player.equip[src.slot]?.id === src.id) {
      engine.removeEquipCard(player.seatIndex, src.slot);
    }
  }
  engine.deck.putToResolving(cardUse.sourceCards);

  if (cardUse.asCardKey === 'strike') {
    const isFreeSuit =
      cardUse.effectiveSuit !== 'none' &&
      player.turnFlags.unlimitedSuits.includes(cardUse.effectiveSuit);
    const isFreeQiangwu =
      player.turnFlags.qiangwuRank !== undefined &&
      cardUse.sourceCards.length === 1 &&
      cardUse.sourceCards[0].rank > player.turnFlags.qiangwuRank;
    const isFreeXiongluan =
      resolvedTarget !== undefined && player.turnFlags.xiongluanTargetSeat === resolvedTarget;
    if (!isFreeSuit && !isFreeQiangwu && !isFreeXiongluan) {
      player.turnFlags.strikesUsed += 1;
    }
    player.turnFlags.usedOrPlayedStrike = true;
  }

  player.turnFlags.cardsUsedInPlayPhase += 1;
  const defType = engine.getCardDef(cardUse.asCardKey).type;
  if (
    defType === 'trick' &&
    engine.getEnabledSkills(player).some((s) => s.meta.id === 'sly_zhixi')
  ) {
    player.turnFlags.zhixiLocked = true;
    engine.addLog('skill', `${player.name}受锁定技【止息】影响，使用锦囊牌后本回合不能再使用牌！`);
  }

  const targetName =
    resolvedTarget !== undefined ? `，目标为${engine.getPlayer(resolvedTarget).name}` : '';
  engine.clearTableCards();
  if (resolvedTarget !== undefined) {
    engine.recordActionArrow(
      player.seatIndex,
      [resolvedTarget],
      cardUse.asCardName,
      cardUse.asCardKey === 'strike' ? 'attack' : 'trick',
    );
  } else if (cardUse.asCardKey === 'nanman') {
    engine.recordActionArrow(
      player.seatIndex,
      engine.getOtherAliveSeats(player.seatIndex),
      cardUse.asCardName,
      'trick',
    );
  } else {
    engine.clearActionArrow();
  }
  engine.recordTableCard(player.seatIndex, cardUse, targetName ? `→ ${engine.getPlayer(resolvedTarget!).name}` : undefined);
  engine.addLog(
    'action',
    `${player.name}${cardUse.skillName ? `发动【${cardUse.skillName}】` : ''}使用了【${cardUse.asCardName}】${targetName}。`,
  );

  runSkillHookChain(
    engine,
    player,
    (skill, next) => skill.hooks!.onCardUsed!(engine, player, cardUse, next),
    () => {
      handler.resolve(engine, player, cardUse, resolvedTarget, () => {
        runSkillHookChain(
          engine,
          player,
          (skill, next) => skill.hooks!.onCardResolved!(engine, player, cardUse, next),
          () => {
            if (!player.turnFlags.usedCardTypes.includes(defType)) {
              player.turnFlags.usedCardTypes.push(defType);
            }
            engine.deck.flushResolvingToDiscard(sourceIds);
            advanceIfCurrentDead(engine);
          },
          { timingLabel: `使用【${cardUse.asCardName}】结算后`, match: (s) => Boolean(s.hooks?.onCardResolved) },
        );
      });
    },
    {
      timingLabel: `使用【${cardUse.asCardName}】时`,
      match: (s) => Boolean(s.hooks?.onCardUsed),
    },
  );

  return { ok: true };
}

export function executeClientAction(
  engine: GameEngine,
  seatIndex: number,
  action: ClientAction,
): ActionResult {
  if (engine.phase === 'game_over') {
    return { ok: false, error: '对局已结束' };
  }

  if (action.type === 'MULLIGAN_SWAP') {
    return executeMulliganSwap(engine, seatIndex);
  }
  if (action.type === 'MULLIGAN_CONFIRM') {
    return executeMulliganConfirm(engine, seatIndex);
  }

  if (action.type === 'RESPOND') {
    const req = engine.pendingRequest;
    if (!req) return { ok: false, error: '当前没有等待响应的请求' };
    if (req.type === 'blind_wait') return { ok: false, error: '正在等待响应结算，请稍候' };
    if (req.id !== action.requestId) return { ok: false, error: '请求已过期' };
    if (req.targetSeat !== seatIndex) return { ok: false, error: '当前不是你响应' };

    engine.pendingRequest = null;
    req.resolve(action);
    advanceIfCurrentDead(engine);
    engine.notifyStateChange();
    return { ok: true };
  }

  if (engine.pendingRequest) {
    return { ok: false, error: '请先处理当前的待响应请求' };
  }
  if (engine.phase !== 'play' || engine.currentSeat !== seatIndex) {
    return { ok: false, error: '当前不是你的出牌阶段' };
  }

  const player = engine.getPlayer(seatIndex);
  if (!player.alive) return { ok: false, error: '你已阵亡' };

  if (action.type === 'END_PLAY_PHASE') {
    engine.clearTableCards();
    engine.clearActionArrow();
    runDiscardPhase(engine);
    engine.notifyStateChange();
    return { ok: true };
  }

  if (action.type === 'PLAY_CARD') {
    const card = player.hand.find((c) => c.id === action.cardId);
    if (!card) return { ok: false, error: '手牌中不存在该牌' };
    const cardUse: CardUse = {
      asCardKey: card.key,
      asCardName: card.name,
      sourceCards: [card],
      effectiveSuit: engine.getEffectiveSuit(card, player),
      effectiveColor: engine.getEffectiveColor(card, player),
      nature: card.nature ?? 'normal',
    };
    const res = executeCardUse(engine, player, cardUse, action.targetSeat);
    if (res.ok) engine.notifyStateChange();
    return res;
  }

  if (action.type === 'PLAY_CONVERTED_CARD') {
    const built = engine.buildConvertedCardUse(
      player,
      action.skillId,
      action.asCardKey,
      'play',
      action.handCardIds,
      action.equipSlots,
    );
    if (!built) return { ok: false, error: '不满足技能转化条件' };
    const res = executeCardUse(engine, player, built, action.targetSeat);
    if (res.ok) engine.notifyStateChange();
    return res;
  }

  if (action.type === 'USE_ACTIVE_SKILL') {
    const skill = engine.getEnabledSkills(player).find((s) => s.meta.id === action.skillId);
    const usage = skill?.active?.getUsage(engine, player);
    if (!skill?.active || !usage) return { ok: false, error: '当前无法发动该主动技' };
    const total = action.handCardIds.length + action.equipSlots.length;
    if (total < usage.minCards || total > usage.maxCards) {
      return { ok: false, error: `请选择 ${usage.minCards}～${usage.maxCards} 张牌` };
    }
    skill.active.execute(
      engine,
      player,
      {
        handCardIds: action.handCardIds,
        equipSlots: action.equipSlots,
        targetSeat: action.targetSeat,
      },
      () => {
        advanceIfCurrentDead(engine);
      },
    );
    advanceIfCurrentDead(engine);
    engine.notifyStateChange();
    return { ok: true };
  }

  return { ok: false, error: '不支持的操作类型' };
}
