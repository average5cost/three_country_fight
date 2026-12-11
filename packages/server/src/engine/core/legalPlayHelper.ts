import type {
  Card,
  CardUse,
  EquipSlot,
  LegalPlayView,
  UsableActiveSkillView,
  UsableConvertSkillView,
} from '@sgs/shared';
import type { PlayerState } from './types.js';
import type { GameEngine } from './gameEngine.js';

const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'horsePlus', 'horseMinus'];

function buildPreviewCardUse(engine: GameEngine, player: PlayerState, card: Card, asCardKey = card.key): CardUse {
  const def = engine.getCardDef(asCardKey);
  return {
    asCardKey,
    asCardName: def.name,
    sourceCards: [card],
    effectiveSuit: engine.getEffectiveSuit(card, player),
    effectiveColor: engine.getEffectiveColor(card, player),
    nature: def.nature ?? 'normal',
  };
}

/**
 * 计算出牌阶段当前玩家的全部合法操作（出牌、目标、主动技、转化技），确保规则完全在后端裁定。
 */
export function computeLegalPlayView(engine: GameEngine, player: PlayerState): LegalPlayView {
  const hasZhixi = engine.getEnabledSkills(player).some((s) => s.meta.id === 'sly_zhixi');
  const zhixiBlocked =
    player.turnFlags.zhixiLocked || (hasZhixi && player.turnFlags.cardsUsedInPlayPhase >= player.hp);
  if (player.turnFlags.yijueNoPlay || player.turnFlags.lockedByXiongluan || zhixiBlocked) {
    return {
      playableHandCardIds: [],
      cardValidTargets: {},
      usableActiveSkills: [],
      usableConvertSkills: [],
      canEndPlayPhase: true,
    };
  }
  const playableHandCardIds: string[] = [];
  const cardValidTargets: Record<string, number[]> = {};

  for (const card of player.hand) {
    const handler = engine.cardRegistry.get(card.key);
    if (!handler) continue;
    const preview = buildPreviewCardUse(engine, player, card);
    if (!handler.canUse(engine, player, preview)) continue;
    playableHandCardIds.push(card.id);
    cardValidTargets[card.id] = handler.needsTarget
      ? handler.getValidTargets(engine, player, preview)
      : [];
  }

  const usableActiveSkills: UsableActiveSkillView[] = [];
  for (const skill of engine.getEnabledSkills(player)) {
    const usage = skill.active?.getUsage(engine, player);
    if (usage) usableActiveSkills.push(usage);
  }

  const rawConversions = engine.getUsableConversions(player, 'play');
  const usableConvertSkills: UsableConvertSkillView[] = [];

  for (const conv of rawConversions) {
    const handler = engine.cardRegistry.get(conv.asCardKey);
    if (!handler) continue;

    const validHandIds = conv.validHandCardIds.filter((id) => {
      const card = player.hand.find((c) => c.id === id);
      if (!card) return false;
      return handler.canUse(engine, player, buildPreviewCardUse(engine, player, card, conv.asCardKey));
    });

    const validSlots = conv.validEquipSlots.filter((slot) => {
      const card = player.equip[slot];
      if (!card) return false;
      return handler.canUse(engine, player, buildPreviewCardUse(engine, player, card, conv.asCardKey));
    });

    if (validHandIds.length > 0 || validSlots.length > 0) {
      const sampleCard =
        validHandIds.length > 0
          ? player.hand.find((c) => c.id === validHandIds[0])
          : player.equip[validSlots[0]];
      const sampleUse = sampleCard
        ? buildPreviewCardUse(engine, player, sampleCard, conv.asCardKey)
        : undefined;
      const validTargetSeats = handler.needsTarget
        ? handler.getValidTargets(engine, player, sampleUse)
        : [];
      usableConvertSkills.push({
        ...conv,
        validHandCardIds: validHandIds,
        validEquipSlots: validSlots,
        needsTarget: handler.needsTarget,
        validTargetSeats,
      });
    }
  }

  return {
    playableHandCardIds,
    cardValidTargets,
    usableActiveSkills,
    usableConvertSkills,
    canEndPlayPhase: true,
  };
}

export function getAllEquipSlots(): EquipSlot[] {
  return EQUIP_SLOTS;
}
