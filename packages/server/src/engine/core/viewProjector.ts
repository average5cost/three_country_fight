import type {
  ClientGameView,
  PendingRequestView,
  PlayerView,
  RuntimeSkillView,
} from '@sgs/shared';
import type { GameEngine } from './gameEngine.js';
import { computeLegalPlayView } from './legalPlayHelper.js';
import { buildMulliganView } from './mulliganService.js';

/**
 * 视角脱敏投影器（ViewProjector）：
 * 针对每个观战/参战座位生成专属视图，隐藏他人手牌内容与未公开身份，杜绝前端窥屏。
 */
export function projectGameView(engine: GameEngine, viewerSeat: number): ClientGameView {
  const n = engine.players.length;
  const players: PlayerView[] = engine.players.map((p) => {
    const isSelf = p.seatIndex === viewerSeat;
    const roleVisible = isSelf || p.roleVisibleToAll || !p.alive || engine.phase === 'game_over';
    const turnOrder = ((p.seatIndex - engine.firstTurnSeat + n) % n) + 1;

    const activeSkills: RuntimeSkillView[] = p.activeSkills.map((rs) => {
      const def = engine.skillRegistry.get(rs.id);
      return {
        id: rs.id,
        name: def?.meta.name ?? rs.id,
        category: def?.meta.category ?? 'normal',
        desc: def?.meta.desc ?? '',
        source: rs.source,
        disabled: rs.disabledUntilEndOfTurn,
      };
    });

    const displayMarks: Record<string, number> = {};
    for (const [k, v] of Object.entries(p.marks)) {
      if (v > 0) displayMarks[k] = v;
    }
    if (p.activeSkills.some((rs) => rs.id === 'yuji_chanyuan')) displayMarks['chanyuan'] = 1;
    if (p.activeSkills.some((rs) => rs.id === 'sly_zhixi')) displayMarks['zhixi'] = 1;
    if (p.zhenguBySeat !== undefined) displayMarks['zhengu'] = 1;
    if (p.abolishedEquip || p.abolishedJudge) displayMarks['abolished'] = 1;

    const publicZones: Record<string, typeof p.hand> = {};
    for (const [zk, cards] of Object.entries(p.zones)) {
      if (cards.length > 0) publicZones[zk] = [...cards];
    }

    return {
      seatIndex: p.seatIndex,
      turnOrder,
      name: p.name,
      nickname: p.nickname,
      isAI: p.isAI,
      connected: p.connected,
      role: p.role,
      roleVisible,
      team: p.team,
      hero: engine.toHeroDetail(p.hero),
      effectiveFaction: p.factionOverride ?? p.hero.faction,
      effectiveGender: p.genderOverride ?? p.hero.gender,
      hp: p.hp,
      maxHp: p.maxHp,
      alive: p.alive,
      flipped: p.flipped,
      hand: isSelf ? [...p.hand] : [],
      handCount: p.hand.length,
      equip: { ...p.equip },
      judgeArea: [...p.judgeArea],
      activeSkills,
      marks: displayMarks,
      publicZones,
      strikesUsed: p.turnFlags.strikesUsed,
      strikeLimit: engine.getStrikeLimit(p),
      handLimit: engine.getHandLimit(p),
      isCurrentTurn: p.seatIndex === engine.currentSeat && engine.phase !== 'game_over',
      distanceFromViewer: isSelf ? 0 : engine.getDistance(viewerSeat, p.seatIndex),
    };
  });

  const pendingReq = engine.pendingRequest;
  let pending: PendingRequestView | null = null;
  if (pendingReq) {
    const isBlind = pendingReq.type === 'blind_wait';
    const isForViewer = !isBlind && pendingReq.targetSeat === viewerSeat;
    const otherTargetName =
      !isBlind && pendingReq.targetSeat >= 0
        ? engine.getPlayer(pendingReq.targetSeat).name
        : '';
    const nonViewerPrompt = isBlind
      ? pendingReq.prompt
      : pendingReq.type === 'ask_wuxie'
        ? '请等待【无懈可击】响应...'
        : pendingReq.type === 'ask_dodge'
          ? `等待 ${otherTargetName} 响应【闪】...`
          : pendingReq.type === 'ask_strike'
            ? `等待 ${otherTargetName} 响应【杀】...`
            : pendingReq.type === 'ask_peach'
              ? '等待全场响应【桃】...'
              : pendingReq.type === 'arrange_deck'
                ? `等待 ${otherTargetName} 发动【${pendingReq.skillName ?? '观星'}】...`
                : `等待 ${otherTargetName} 响应...`;
    const hideSeatFromOthers =
      !isForViewer && (pendingReq.type === 'ask_wuxie' || pendingReq.type === 'ask_peach');
    const respondingSeat = isBlind
      ? (pendingReq.highlightSeat ?? -1)
      : hideSeatFromOthers
        ? -1
        : pendingReq.targetSeat;
    pending = {
      id: pendingReq.id,
      type: pendingReq.type,
      targetSeat: hideSeatFromOthers ? -1 : pendingReq.targetSeat,
      respondingSeat,
      isForViewer,
      prompt: isForViewer ? pendingReq.prompt : nonViewerPrompt,
      canCancel: isForViewer ? pendingReq.canCancel : false,
      minCount: isForViewer ? pendingReq.minCount : undefined,
      maxCount: isForViewer ? pendingReq.maxCount : undefined,
      validHandCardIds: isForViewer ? pendingReq.validHandCardIds : undefined,
      validEquipSlots: isForViewer ? pendingReq.validEquipSlots : undefined,
      convertSkills: isForViewer ? pendingReq.convertSkills : undefined,
      targetSeatOfChoice: isForViewer ? pendingReq.targetSeatOfChoice : undefined,
      targetCardOptions: isForViewer ? pendingReq.targetCardOptions : undefined,
      skillId: pendingReq.skillId,
      skillName: pendingReq.skillName,
      options: isForViewer ? pendingReq.options : undefined,
      suits: isForViewer ? pendingReq.suits : undefined,
      judgeCard: pendingReq.judgeCard,
      judgeReason: pendingReq.judgeReason,
      arrangeCards: isForViewer && pendingReq.arrangeCards ? [...pendingReq.arrangeCards] : undefined,
      arrangeMeta: isForViewer ? pendingReq.arrangeMeta : undefined,
      waitDurationMs: isBlind ? pendingReq.waitDurationMs : undefined,
    };
  }

  const viewer = engine.players[viewerSeat];
  const canPlayNow =
    engine.phase === 'play' &&
    engine.currentSeat === viewerSeat &&
    !pendingReq &&
    viewer?.alive;

  return {
    roomId: engine.roomId,
    modeId: engine.mode.metadata.id,
    viewerSeat,
    turnNumber: engine.turnNumber,
    currentSeat: engine.currentSeat,
    phase: engine.phase,
    mulligan: buildMulliganView(engine, viewerSeat),
    winnerSeats: [...engine.winnerSeats],
    winnerText: engine.winnerText,
    deckCount: engine.deck.getDrawCount(),
    discardCount: engine.deck.getDiscardCount(),
    topDiscard: engine.deck.getTopDiscard(),
    tableCards: [...engine.tableCards],
    activeArrow: engine.activeArrow
      ? { ...engine.activeArrow, toSeats: [...engine.activeArrow.toSeats] }
      : null,
    lastDamage: engine.lastDamage ? { ...engine.lastDamage } : null,
    players,
    legalPlay: canPlayNow ? computeLegalPlayView(engine, viewer) : null,
    pending,
    logs: [...engine.logs],
  };
}
