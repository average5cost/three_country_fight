import React from 'react';
import type {
  EquipSlot,
  LegalPlayView,
  PendingRequestView,
  PlayerView,
  UsableActiveSkillView,
  UsableConvertSkillView,
} from '@sgs/shared';

interface SelfOpsBarProps {
  self: PlayerView;
  legal: LegalPlayView | null;
  pending: PendingRequestView | null;
  isBarPending: boolean;
  activeSkill: UsableActiveSkillView | null;
  activeConvert: UsableConvertSkillView | null;
  pickingTargetCardName: string | null;
  selectedTargetSeat: number | null;
  selectedHandIds: string[];
  selectedEquipSlots: EquipSlot[];
  onConfirmSkill: () => void;
  onConfirmPending: () => void;
  onCancelPending: () => void;
  onCancelSelection: () => void;
  onEndPlayPhase: () => void;
}

export const SelfOpsBar: React.FC<SelfOpsBarProps> = ({
  self,
  legal,
  pending,
  isBarPending,
  activeSkill,
  activeConvert,
  pickingTargetCardName,
  selectedTargetSeat,
  selectedHandIds,
  selectedEquipSlots,
  onConfirmSkill,
  onConfirmPending,
  onCancelPending,
  onCancelSelection,
  onEndPlayPhase,
}) => {
  const totalSel = selectedHandIds.length + selectedEquipSlots.length;
  const strikeLimitText = self.strikeLimit >= 99 ? '无限' : String(self.strikeLimit);
  const activeNeedsTgt = Boolean(activeSkill?.needsTarget && activeSkill.validTargetSeats.length > 1);
  const convNeedsTgt = Boolean(activeConvert?.needsTarget && (activeConvert.validTargetSeats?.length ?? 0) > 1);
  const canConfirmActive = Boolean(
    activeSkill &&
      totalSel >= activeSkill.minCards &&
      totalSel <= activeSkill.maxCards &&
      (!activeNeedsTgt || selectedTargetSeat !== null),
  );
  const canConfirmConvert = Boolean(
    activeConvert && totalSel === 1 && (!convNeedsTgt || selectedTargetSeat !== null),
  );
  const minPending = pending?.minCount ?? 1;
  const maxPending = pending?.maxCount ?? 1;
  const canConfirmPending = isBarPending && totalSel >= minPending && totalSel <= maxPending;

  const hasContent = Boolean(pickingTargetCardName || activeSkill || activeConvert || isBarPending || legal);
  if (!hasContent) return null;

  return (
    <div className="self-ops-strip">
      {pickingTargetCardName && !isBarPending && (
        <>
          <span className="skill-hint-text" style={{ color: '#ffada7' }}>
            请点击上方高亮武将以使用【{pickingTargetCardName}】
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
            取消
          </button>
        </>
      )}

      {activeSkill && !isBarPending && (
        <>
          <span className="skill-hint-text">{activeSkill.hint}</span>
          <button type="button" className="btn btn-primary btn-sm" disabled={!canConfirmActive} onClick={onConfirmSkill}>
            确定发动
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
            取消
          </button>
        </>
      )}

      {activeConvert && !isBarPending && (
        <>
          <span className="skill-hint-text">{activeConvert.hint}</span>
          <button type="button" className="btn btn-primary btn-sm" disabled={!canConfirmConvert} onClick={onConfirmSkill}>
            当【{activeConvert.asCardName}】打出
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
            取消
          </button>
        </>
      )}

      {isBarPending && pending && (
        <>
          <button type="button" className="btn btn-primary btn-sm" disabled={!canConfirmPending} onClick={onConfirmPending}>
            确定（{totalSel}/{minPending}）
          </button>
          {pending.canCancel && (
            <button type="button" className="btn btn-danger btn-sm" onClick={onCancelPending}>
              放弃 / 跳过
            </button>
          )}
        </>
      )}

      {legal && !isBarPending && (
        <>
          <span className="strike-counter">杀 {self.strikesUsed}/{strikeLimitText}</span>
          <button type="button" className="btn btn-danger btn-sm" onClick={onEndPlayPhase}>
            结束出牌
          </button>
        </>
      )}
    </div>
  );
};
