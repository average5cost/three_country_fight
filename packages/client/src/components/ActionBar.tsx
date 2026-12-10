import React from 'react';
import type {
  EquipSlot,
  LegalPlayView,
  PlayerView,
  UsableActiveSkillView,
  UsableConvertSkillView,
} from '@sgs/shared';

interface ActionBarProps {
  self: PlayerView;
  legal: LegalPlayView;
  activeSkill: UsableActiveSkillView | null;
  activeConvert: UsableConvertSkillView | null;
  selectedHandIds: string[];
  selectedEquipSlots: EquipSlot[];
  onToggleActiveSkill: (skillId: string) => void;
  onToggleConvertSkill: (skillId: string) => void;
  onConfirmSkill: () => void;
  onCancelSelection: () => void;
  onEndPlayPhase: () => void;
}

export const ActionBar: React.FC<ActionBarProps> = ({
  self,
  legal,
  activeSkill,
  activeConvert,
  selectedHandIds,
  selectedEquipSlots,
  onToggleActiveSkill,
  onToggleConvertSkill,
  onConfirmSkill,
  onCancelSelection,
  onEndPlayPhase,
}) => {
  const totalSel = selectedHandIds.length + selectedEquipSlots.length;
  const strikeLimitText = self.strikeLimit >= 99 ? '无限' : String(self.strikeLimit);

  const canConfirmActive = activeSkill
    ? totalSel >= activeSkill.minCards && totalSel <= activeSkill.maxCards
    : false;
  const canConfirmConvert = activeConvert ? totalSel === 1 : false;

  return (
    <div className="action-bar">
      <div className="row-wrap">
        <span style={{ fontSize: 12, color: 'var(--gold-bright)' }}>
          出牌阶段（杀 {self.strikesUsed}/{strikeLimitText}）
        </span>

        {legal.usableActiveSkills.map((sk) => {
          const active = activeSkill?.skillId === sk.skillId;
          return (
            <button
              key={sk.skillId}
              type="button"
              className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
              title={sk.hint}
              onClick={() => onToggleActiveSkill(sk.skillId)}
            >
              发动【{sk.skillName}】
            </button>
          );
        })}

        {legal.usableConvertSkills.map((cv) => {
          const active = activeConvert?.skillId === cv.skillId;
          return (
            <button
              key={`${cv.skillId}_${cv.asCardKey}`}
              type="button"
              className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
              title={cv.hint}
              onClick={() => onToggleConvertSkill(cv.skillId)}
            >
              【{cv.skillName}】当【{cv.asCardName}】
            </button>
          );
        })}
      </div>

      <div className="row-wrap">
        {activeSkill && (
          <>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{activeSkill.hint}</span>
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

        {activeConvert && (
          <>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{activeConvert.hint}</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canConfirmConvert}
              onClick={onConfirmSkill}
            >
              确认出牌
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelSelection}>
              取消
            </button>
          </>
        )}

        <button type="button" className="btn btn-danger btn-sm" onClick={onEndPlayPhase}>
          结束出牌
        </button>
      </div>
    </div>
  );
};
