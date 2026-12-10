import React from 'react';
import type { EquipSlot, PendingRequestView } from '@sgs/shared';

interface PendingBarProps {
  pending: PendingRequestView;
  selectedHandIds: string[];
  selectedEquipSlots: EquipSlot[];
  activeConvertSkillId: string | null;
  onSelectConvertSkill: (skillId: string | null) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const PendingBar: React.FC<PendingBarProps> = ({
  pending,
  selectedHandIds,
  selectedEquipSlots,
  activeConvertSkillId,
  onSelectConvertSkill,
  onConfirm,
  onCancel,
}) => {
  if (!pending.isForViewer) {
    return (
      <div className="pending-bar" style={{ borderColor: 'var(--border-gold)' }}>
        <span>{pending.prompt}</span>
      </div>
    );
  }

  const totalSelected = selectedHandIds.length + selectedEquipSlots.length;
  const minNeed = pending.minCount ?? 1;
  const maxNeed = pending.maxCount ?? 1;
  const canConfirm = totalSelected >= minNeed && totalSelected <= maxNeed;

  return (
    <div className="pending-bar">
      <div>
        <div style={{ fontWeight: 600, color: 'var(--gold-bright)' }}>{pending.prompt}</div>
        {pending.convertSkills && pending.convertSkills.length > 0 && (
          <div className="row-wrap" style={{ marginTop: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>转化技能：</span>
            {pending.convertSkills.map((cv) => {
              const active = activeConvertSkillId === cv.skillId;
              return (
                <button
                  key={`${cv.skillId}_${cv.asCardKey}`}
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                  title={cv.hint}
                  onClick={() => onSelectConvertSkill(active ? null : cv.skillId)}
                >
                  【{cv.skillName}】当【{cv.asCardName}】
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!canConfirm}
          onClick={onConfirm}
        >
          确认（已选 {totalSelected}/{minNeed}）
        </button>
        {pending.canCancel && (
          <button type="button" className="btn btn-danger btn-sm" onClick={onCancel}>
            放弃 / 跳过
          </button>
        )}
      </div>
    </div>
  );
};
