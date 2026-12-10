import React from 'react';
import type {
  EquipSlot,
  LegalPlayView,
  PendingRequestView,
  PlayerView,
  UsableActiveSkillView,
  UsableConvertSkillView,
} from '@sgs/shared';

interface SelfSkillBarProps {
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
  onToggleActiveSkill: (skillId: string) => void;
  onToggleConvertSkill: (skillId: string) => void;
  onConfirmSkill: () => void;
  onConfirmPending?: () => void;
  onCancelPending?: () => void;
  onCancelSelection: () => void;
  onEndPlayPhase: () => void;
}

export const SelfSkillBar: React.FC<SelfSkillBarProps> = ({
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
  onToggleActiveSkill,
  onToggleConvertSkill,
  onConfirmSkill,
  onConfirmPending,
  onCancelPending,
  onCancelSelection,
  onEndPlayPhase,
}) => {
  const totalSel = selectedHandIds.length + selectedEquipSlots.length;
  const strikeLimitText = self.strikeLimit >= 99 ? '无限' : String(self.strikeLimit);

  const activeNeedsTargetPick = Boolean(
    activeSkill && activeSkill.needsTarget && activeSkill.validTargetSeats.length > 1,
  );
  const convertNeedsTargetPick = Boolean(
    activeConvert && activeConvert.needsTarget && (activeConvert.validTargetSeats?.length ?? 0) > 1,
  );
  const canConfirmActive = activeSkill
    ? totalSel >= activeSkill.minCards &&
      totalSel <= activeSkill.maxCards &&
      (!activeNeedsTargetPick || selectedTargetSeat !== null)
    : false;
  const canConfirmConvert = activeConvert ? totalSel === 1 && (!convertNeedsTargetPick || selectedTargetSeat !== null) : false;
  const minPending = pending?.minCount ?? 1;
  const maxPending = pending?.maxCount ?? 1;
  const canConfirmPending = isBarPending && totalSel >= minPending && totalSel <= maxPending;

  return (
    <div className="self-skill-bar">
      <div className="skill-btn-group">
        {self.activeSkills.map((sk) => {
          const usableActive = legal?.usableActiveSkills.find((u) => u.skillId === sk.id);
          const usableConvert = isBarPending
            ? pending?.convertSkills?.find((c) => c.skillId === sk.id)
            : legal?.usableConvertSkills.find((c) => c.skillId === sk.id);

          const isUsable = Boolean(usableActive || usableConvert);
          const isSelected =
            activeSkill?.skillId === sk.id || activeConvert?.skillId === sk.id;
          const cls = [
            'skill-btn',
            isUsable ? 'usable' : 'inactive',
            isSelected ? 'selected' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={sk.id}
              type="button"
              className={cls}
              disabled={!isUsable}
              title={usableActive?.hint ?? usableConvert?.hint ?? sk.desc}
              onClick={() => {
                if (usableActive) onToggleActiveSkill(sk.id);
                else if (usableConvert) onToggleConvertSkill(sk.id);
              }}
            >
              {sk.name}
            </button>
          );
        })}
      </div>

      <div className="skill-ops-group">
        {pickingTargetCardName && !isBarPending && (
          <>
            <span className="skill-hint-text" style={{ color: '#ffada7' }}>
              请点击上方高亮目标以使用【{pickingTargetCardName}】
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
              取消
            </button>
          </>
        )}

        {activeSkill && !isBarPending && (
          <>
            <span className="skill-hint-text">{activeSkill.hint}</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canConfirmActive}
              onClick={onConfirmSkill}
            >
              确认发动
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
              取消
            </button>
          </>
        )}

        {activeConvert && !isBarPending && (
          <>
            <span className="skill-hint-text">{activeConvert.hint}</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canConfirmConvert}
              onClick={onConfirmSkill}
            >
              当【{activeConvert.asCardName}】打出
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
              取消
            </button>
          </>
        )}

        {isBarPending && pending && (
          <>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canConfirmPending}
              onClick={onConfirmPending}
            >
              确认响应（{totalSel}/{minPending}）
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
            <span className="strike-counter">
              杀 {self.strikesUsed}/{strikeLimitText}
            </span>
            <button type="button" className="btn btn-danger btn-sm" onClick={onEndPlayPhase}>
              结束出牌
            </button>
          </>
        )}
      </div>
    </div>
  );
};
