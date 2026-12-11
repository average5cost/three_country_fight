import type { Card } from '@sgs/shared';
import type { GameEngine } from '../../core/gameEngine.js';
import type { PlayerState } from '../../core/types.js';

function getDelayedTrickType(card: Card): 'lebusishu' | 'bingliang' | 'shandian' {
  if (card.subType === 'trick_delay') {
    if (card.key === 'lebusishu' || card.key === 'bingliang' || card.key === 'shandian') {
      return card.key;
    }
  }
  return card.suit === 'diamond' ? 'lebusishu' : 'bingliang';
}

export function buildJudgeHints(player: PlayerState): string[] {
  const hints: string[] = [];
  for (let i = player.judgeArea.length - 1; i >= 0; i--) {
    const key = getDelayedTrickType(player.judgeArea[i]);
    if (key === 'lebusishu') hints.push('【乐不思蜀】需红桃免乐');
    else if (key === 'bingliang') hints.push('【兵粮寸断】需梅花免兵');
    else hints.push('【闪电】需避开黑桃 2~9');
  }
  return hints;
}

export function runGuanxing(
  engine: GameEngine,
  player: PlayerState,
  opts: {
    skillId: string;
    phase: 'prepare' | 'end';
    count: number;
    canRepeatOnAllBottom?: boolean;
  },
  next: () => void,
): void {
  const peeked = engine.deck.draw(opts.count);
  if (peeked.length === 0) {
    next();
    return;
  }

  // 暂存入结算追踪区，确保等待玩家拖拽期间牌堆总数依然严格守恒
  engine.deck.putToResolving(peeked);
  const aliveCount = engine.players.filter((p) => p.alive).length;
  const judgeHints = opts.phase === 'prepare' ? buildJudgeHints(player) : [];
  const phaseLabel = opts.phase === 'prepare' ? '准备阶段' : '结束阶段';

  engine.setPending({
    type: 'arrange_deck',
    targetSeat: player.seatIndex,
    prompt: `${phaseLabel}【观星】：当前存活 ${aliveCount} 人，观看牌堆顶 ${peeked.length} 张牌，请拖拽排序并分配至牌堆顶/底`,
    canCancel: false,
    skillId: opts.skillId,
    skillName: '观星',
    arrangeCards: [...peeked],
    arrangeMeta: {
      aliveCount,
      phase: opts.phase,
      judgeHints,
      canRepeatOnAllBottom: opts.canRepeatOnAllBottom,
    },
    resolve: (res) => {
      const byId = new Map(peeked.map((c) => [c.id, c]));
      const used = new Set<string>();
      const topCards: Card[] = [];
      const bottomCards: Card[] = [];

      for (const id of res.topCardIds ?? []) {
        const card = byId.get(id);
        if (card && !used.has(id)) {
          used.add(id);
          topCards.push(card);
        }
      }
      for (const id of res.bottomCardIds ?? []) {
        const card = byId.get(id);
        if (card && !used.has(id)) {
          used.add(id);
          bottomCards.push(card);
        }
      }
      for (const card of peeked) {
        if (!used.has(card.id)) topCards.push(card);
      }

      engine.deck.claimCards(peeked.map((c) => c.id));
      if (topCards.length > 0) engine.deck.putToTop(topCards);
      if (bottomCards.length > 0) engine.deck.putToBottom(bottomCards);

      if (opts.canRepeatOnAllBottom && opts.phase === 'prepare' && topCards.length === 0) {
        player.turnFlags.guanxingAllBottom = true;
      }

      engine.addLog(
        'skill',
        `${player.name}发动【观星】（观 ${peeked.length} 张），将 ${topCards.length} 张置于牌堆顶、${bottomCards.length} 张置于牌堆底。`,
      );
      next();
    },
  });
}
