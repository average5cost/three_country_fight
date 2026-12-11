import React from 'react';
import type {
  LegalPlayView,
  PendingRequestView,
  PlayerView,
  UsableActiveSkillView,
  UsableConvertSkillView,
} from '@sgs/shared';

interface SelfSkillColumnProps {
  self: PlayerView;
  legal: LegalPlayView | null;
  pending: PendingRequestView | null;
  isBarPending: boolean;
  activeSkill: UsableActiveSkillView | null;
  activeConvert: UsableConvertSkillView | null;
  onToggleActiveSkill: (skillId: string) => void;
  onToggleConvertSkill: (skillId: string) => void;
}

export const SelfSkillColumn: React.FC<SelfSkillColumnProps> = ({
  self,
  legal,
  pending,
  isBarPending,
  activeSkill,
  activeConvert,
  onToggleActiveSkill,
  onToggleConvertSkill,
}) => (
  <div className="self-skill-col">
    <div className="skill-stack">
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
          'skill-btn-block',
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

    <div className="hand-ratio-badge" title={`当前手牌 ${self.handCount} / 手牌上限 ${self.handLimit}`}>
      手牌 {self.handCount}/{self.handLimit}
    </div>
  </div>
);
