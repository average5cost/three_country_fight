import type { Card, ClientAction, PendingRequestView, Suit } from '@sgs/shared';
import type { GameEngine } from '../core/gameEngine.js';
import { shouldBotSaveDying } from './targetSelector.js';

export function cardKeepScore(card: Card): number {
  switch (card.key) {
    case 'peach':
      return 100;
    case 'wuxie':
      return 88;
    case 'wuzhong':
      return 85;
    case 'lebusishu':
      return 80;
    case 'bingliang':
      return 74;
    case 'dodge':
      return 70;
    case 'shunshou':
      return 65;
    case 'guohe':
      return 60;
    case 'renwang_shield':
    case 'bagua_array':
      return 55;
    case 'strike':
      return 48 + (card.color === 'red' ? 4 : 0);
    case 'duel':
    case 'nanman':
      return 45;
    default:
      return 40;
  }
}

export function sortHandByLowestValue(hand: Card[]): Card[] {
  return [...hand].sort((a, b) => cardKeepScore(a) - cardKeepScore(b));
}

function pickCardOrConvert(
  pending: PendingRequestView,
  hand: Card[],
  avoidPeach = true,
): Partial<Extract<ClientAction, { type: 'RESPOND' }>> | null {
  if (pending.validHandCardIds && pending.validHandCardIds.length > 0) {
    return { handCardIds: [pending.validHandCardIds[0]] };
  }
  const conv = pending.convertSkills?.[0];
  if (!conv) return null;
  if (conv.validHandCardIds.length > 0) {
    const sorted = conv.validHandCardIds
      .map((id) => hand.find((c) => c.id === id))
      .filter((c): c is Card => Boolean(c))
      .sort((a, b) => cardKeepScore(a) - cardKeepScore(b));
    const pick = avoidPeach ? sorted.find((c) => c.key !== 'peach') ?? sorted[0] : sorted[0];
    if (pick) return { skillId: conv.skillId, handCardIds: [pick.id] };
  }
  if (conv.validEquipSlots.length > 0) {
    return { skillId: conv.skillId, equipSlots: [conv.validEquipSlots[0]] };
  }
  return null;
}

export function decideBotResponse(
  engine: GameEngine,
  seatIndex: number,
  pending: PendingRequestView,
): ClientAction {
  const player = engine.getPlayer(seatIndex);
  const base = { type: 'RESPOND' as const, requestId: pending.id };

  if (pending.type === 'ask_wuxie') {
    const meta = engine.pendingRequest?.wuxieMeta;
    if (!meta) return { ...base, cancel: true };
    const target = engine.getPlayer(meta.trickTargetSeat);
    const targetIsFriendly =
      target.seatIndex === player.seatIndex || engine.mode.areAllies(player, target);
    const isBeneficial = meta.trickKey === 'wuzhong';
    const shouldPlay = meta.currentlyNullified
      ? (isBeneficial && targetIsFriendly) || (!isBeneficial && !targetIsFriendly)
      : (isBeneficial && !targetIsFriendly) || (!isBeneficial && targetIsFriendly);
    if (!shouldPlay) return { ...base, cancel: true };
    const picked = pickCardOrConvert(pending, player.hand, true);
    return picked ? { ...base, ...picked } : { ...base, cancel: true };
  }

  if (pending.type === 'ask_peach') {
    const dyingSeat = engine.pendingRequest?.dyingSeat ?? seatIndex;
    if (!shouldBotSaveDying(engine, seatIndex, dyingSeat)) {
      return { ...base, cancel: true };
    }
    const picked = pickCardOrConvert(pending, player.hand, false);
    return picked ? { ...base, ...picked } : { ...base, cancel: true };
  }

  if (pending.type === 'ask_dodge' || pending.type === 'ask_strike') {
    const picked = pickCardOrConvert(pending, player.hand, true);
    return picked ? { ...base, ...picked } : { ...base, cancel: true };
  }

  if (pending.type === 'confirm_skill') {
    if (pending.skillId === 'std_luoyi') {
      const hasOffense = player.hand.some((c) => c.key === 'strike' || c.key === 'duel');
      return { ...base, accepted: hasOffense && player.hp >= 2 };
    }
    if (pending.skillId === 'sp_meibu') {
      const actor = engine.getPlayer(engine.currentSeat);
      return { ...base, accepted: !engine.mode.areAllies(player, actor) && player.hand.length >= 2 };
    }
    if (pending.skillId === 'sp_shuliang' || pending.skillId === 'sp_lirang') {
      const actor = engine.getPlayer(engine.currentSeat);
      return { ...base, accepted: engine.mode.areAllies(player, actor) };
    }
    if (pending.skillId === 'jx_jushou') {
      return { ...base, accepted: player.hand.length <= 2 };
    }
    if (pending.skillId === 'lin_songwei') {
      const lord = engine.players.find((p) => p.alive && p.role === 'lord');
      return { ...base, accepted: Boolean(lord && engine.mode.areAllies(player, lord)) };
    }
    return { ...base, accepted: true };
  }

  if (pending.type === 'choose_target_card') {
    const opts = pending.targetCardOptions ?? [];
    const equipOpt = opts.find((o) => o.zone === 'armor' || o.zone === 'weapon');
    const handOpt = opts.find((o) => o.zone === 'hand');
    const picked = equipOpt ?? handOpt ?? opts[0];
    if (!picked) return { ...base, cancel: true };
    return { ...base, targetZone: picked.zone, targetHandIndex: picked.index };
  }

  if (pending.type === 'choose_suit') {
    const suits: Suit[] = pending.suits ?? ['spade', 'heart', 'club', 'diamond'];
    const suit = suits[Math.floor(engine.random() * suits.length)];
    return { ...base, suit };
  }

  if (pending.type === 'choose_option') {
    if (pending.skillId === 'jx_fanjian') {
      return { ...base, optionId: player.hp <= 1 || player.hand.length <= 2 ? 'discard_suit' : 'lose_hp' };
    }
    if (pending.skillId === 'lin_benghuai') {
      return { ...base, optionId: player.hp < player.maxHp ? 'lose_max' : 'lose_hp' };
    }
    if (pending.skillId === 'feng_guhuo_question') {
      const actor = engine.getPlayer(engine.currentSeat);
      const isEnemy = !engine.mode.areAllies(player, actor);
      const dare = isEnemy && (player.hp >= 2 || player.hand.length >= 2) && engine.random() < 0.4;
      return { ...base, optionId: dare ? 'question' : 'pass' };
    }
    if (pending.skillId === 'yuji_penalty') {
      return { ...base, optionId: player.hand.length >= 1 ? 'discard' : 'lose_hp' };
    }
    if (pending.skillId === 'lei_zhengu') {
      const enemyOpt = (pending.options ?? []).find((o) => {
        if (o.id === 'skip') return false;
        const t = engine.getPlayer(Number(o.id));
        return !engine.mode.areAllies(player, t) && t.hand.length > player.hand.length;
      });
      return { ...base, optionId: enemyOpt?.id ?? 'skip' };
    }
    if (pending.skillId === 'yin_yili') {
      const first = (pending.options ?? []).find((o) => o.id.startsWith('ju_'));
      return { ...base, optionId: first?.id ?? 'skip' };
    }
    return { ...base, optionId: pending.options?.[0]?.id };
  }

  if (pending.type === 'pindian_choose') {
    const highest = [...player.hand].sort((a, b) => b.rank - a.rank)[0];
    return { ...base, handCardIds: highest ? [highest.id] : [] };
  }

  if (pending.type === 'modify_judge') {
    return { ...base, cancel: true };
  }

  if (pending.type === 'arrange_deck') {
    const remaining = [...(pending.arrangeCards ?? [])];
    const topIds: string[] = [];
    const pickMatching = (pred: (c: Card) => boolean) => {
      const candidates = remaining.filter(pred).sort((a, b) => cardKeepScore(a) - cardKeepScore(b));
      if (candidates.length === 0) return;
      const chosen = candidates[0];
      topIds.push(chosen.id);
      const idx = remaining.findIndex((c) => c.id === chosen.id);
      if (idx !== -1) remaining.splice(idx, 1);
    };

    // 准备阶段优先为自己判定区的延时锦囊安排免判牌（按后进先出 LIFO 顺序）
    if (pending.arrangeMeta?.phase === 'prepare') {
      for (let i = player.judgeArea.length - 1; i >= 0; i--) {
        const j = player.judgeArea[i];
        const key =
          j.subType === 'trick_delay' ? j.key : j.suit === 'diamond' ? 'lebusishu' : 'bingliang';
        if (key === 'lebusishu') pickMatching((c) => c.suit === 'heart');
        else if (key === 'bingliang') pickMatching((c) => c.suit === 'club');
        else if (key === 'shandian') pickMatching((c) => !(c.suit === 'spade' && c.rank >= 2 && c.rank <= 9));
      }
      // 再挑选至多 2 张高价值牌留作摸牌阶段摸取
      remaining.sort((a, b) => cardKeepScore(b) - cardKeepScore(a));
      while (remaining.length > 0 && topIds.length < player.judgeArea.length + 2) {
        if (cardKeepScore(remaining[0]) < 55) break;
        topIds.push(remaining.shift()!.id);
      }
    }
    const bottomIds = remaining.map((c) => c.id);
    return { ...base, topCardIds: topIds, bottomCardIds: bottomIds };
  }

  // discard_cards（严格从 validHandCardIds 中选取，兼容界铁骑/享乐等限定条件弃牌）
  const need = pending.minCount ?? 1;
  if (pending.canCancel && pending.skillId === 'std_ganglie' && player.hp >= 3 && player.hand.length <= 3) {
    return { ...base, cancel: true };
  }
  const pool =
    pending.validHandCardIds && pending.validHandCardIds.length > 0
      ? player.hand.filter((c) => pending.validHandCardIds!.includes(c.id))
      : player.hand;
  if (pool.length < need && pending.canCancel) {
    return { ...base, cancel: true };
  }
  const toDiscard = sortHandByLowestValue(pool).slice(0, need).map((c) => c.id);
  return { ...base, handCardIds: toDiscard };
}
