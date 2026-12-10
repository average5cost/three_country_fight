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
    return { ...base, optionId: pending.options?.[0]?.id };
  }

  if (pending.type === 'pindian_choose') {
    const highest = [...player.hand].sort((a, b) => b.rank - a.rank)[0];
    return { ...base, handCardIds: highest ? [highest.id] : [] };
  }

  if (pending.type === 'modify_judge') {
    return { ...base, cancel: true };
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
