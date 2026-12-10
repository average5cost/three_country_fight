import { useEffect, useState } from 'react';
import type { ClientAction, ClientGameView, EquipSlot } from '@sgs/shared';
import { isModalPending } from '../components/PendingModal.js';

export function useGameInteraction(
  game: ClientGameView,
  onAction: (action: ClientAction) => void,
) {
  const [selectedHandIds, setSelectedHandIds] = useState<string[]>([]);
  const [selectedEquipSlots, setSelectedEquipSlots] = useState<EquipSlot[]>([]);
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);
  const [activeConvertSkillId, setActiveConvertSkillId] = useState<string | null>(null);
  const [pickingTargetForCardId, setPickingTargetForCardId] = useState<string | null>(null);
  const [selectedTargetSeat, setSelectedTargetSeat] = useState<number | null>(null);

  const pending = game.pending;
  const isBarPending = Boolean(pending && pending.isForViewer && !isModalPending(pending));
  const legal = !pending ? game.legalPlay : null;

  useEffect(() => {
    setSelectedHandIds([]);
    setSelectedEquipSlots([]);
    setActiveSkillId(null);
    const autoConv =
      pending?.isForViewer &&
      (pending.validHandCardIds?.length ?? 0) === 0 &&
      pending.convertSkills?.length === 1
        ? pending.convertSkills[0].skillId
        : null;
    setActiveConvertSkillId(autoConv);
    setPickingTargetForCardId(null);
    setSelectedTargetSeat(null);
  }, [pending?.id, game.phase, game.turnNumber, game.currentSeat]);

  const activeSkill = legal?.usableActiveSkills.find((s) => s.skillId === activeSkillId) ?? null;
  const activeConvert = isBarPending
    ? pending?.convertSkills?.find((c) => c.skillId === activeConvertSkillId) ?? null
    : legal?.usableConvertSkills.find((c) => c.skillId === activeConvertSkillId) ?? null;

  const selectableHandIds = (() => {
    if (isBarPending && pending) {
      return activeConvert ? activeConvert.validHandCardIds : (pending.validHandCardIds ?? []);
    }
    if (activeSkill) return activeSkill.validHandCardIds;
    if (activeConvert) return activeConvert.validHandCardIds;
    return legal?.playableHandCardIds ?? [];
  })();

  const selectableEquipSlots: EquipSlot[] = (() => {
    if (isBarPending && activeConvert) return activeConvert.validEquipSlots;
    if (activeSkill) return activeSkill.validEquipSlots;
    if (activeConvert) return activeConvert.validEquipSlots;
    return [];
  })();

  const maxSelect = isBarPending
    ? (pending?.maxCount ?? 1)
    : activeSkill
      ? activeSkill.maxCards
      : activeConvert
        ? 1
        : 1;

  const toggleHandCard = (cardId: string) => {
    if (!selectableHandIds.includes(cardId)) return;

    // 出牌阶段直接出牌模式（未开启技能/转化且无待响应）
    if (!isBarPending && !activeSkill && !activeConvert && legal) {
      const targets = legal.cardValidTargets[cardId] ?? [];
      if (targets.length <= 1) {
        onAction({ type: 'PLAY_CARD', cardId, targetSeat: targets[0] });
      } else {
        setPickingTargetForCardId(cardId);
      }
      return;
    }

    setSelectedHandIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (maxSelect === 1) {
        setSelectedEquipSlots([]);
        return [cardId];
      }
      if (prev.length + selectedEquipSlots.length >= maxSelect) return prev;
      return [...prev, cardId];
    });
  };

  const toggleEquipSlot = (slot: EquipSlot) => {
    if (!selectableEquipSlots.includes(slot)) return;
    setSelectedEquipSlots((prev) => {
      if (prev.includes(slot)) return prev.filter((s) => s !== slot);
      if (maxSelect === 1) {
        setSelectedHandIds([]);
        return [slot];
      }
      if (prev.length + selectedHandIds.length >= maxSelect) return prev;
      return [...prev, slot];
    });
  };

  return {
    isBarPending,
    legal,
    activeSkill,
    activeConvert,
    selectedHandIds,
    selectedEquipSlots,
    selectableHandIds,
    selectableEquipSlots,
    pickingTargetForCardId,
    setPickingTargetForCardId,
    selectedTargetSeat,
    setSelectedTargetSeat,
    toggleHandCard,
    toggleEquipSlot,
    resetSelection: () => {
      setSelectedHandIds([]);
      setSelectedEquipSlots([]);
      setActiveSkillId(null);
      setActiveConvertSkillId(null);
      setPickingTargetForCardId(null);
      setSelectedTargetSeat(null);
    },
    selectActiveSkill: (id: string | null) => {
      setSelectedHandIds([]);
      setSelectedEquipSlots([]);
      setActiveConvertSkillId(null);
      setPickingTargetForCardId(null);
      setSelectedTargetSeat(null);
      setActiveSkillId((cur) => (cur === id ? null : id));
    },
    selectConvertSkill: (id: string | null) => {
      setSelectedHandIds([]);
      setSelectedEquipSlots([]);
      setActiveSkillId(null);
      setPickingTargetForCardId(null);
      setSelectedTargetSeat(null);
      setActiveConvertSkillId((cur) => (cur === id ? null : id));
    },
  };
}
