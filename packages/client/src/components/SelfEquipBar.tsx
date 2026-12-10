import React from 'react';
import { formatRank, SUIT_SYMBOL, type EquipSlot, type PlayerView } from '@sgs/shared';

interface SelfEquipBarProps {
  player: PlayerView;
  selectableEquipSlots: EquipSlot[];
  selectedEquipSlots: EquipSlot[];
  onToggleEquip: (slot: EquipSlot) => void;
}

const SLOTS: Array<{ slot: EquipSlot; label: string }> = [
  { slot: 'weapon', label: '武器' },
  { slot: 'armor', label: '防具' },
  { slot: 'horsePlus', label: '+1马' },
  { slot: 'horseMinus', label: '-1马' },
];

export const SelfEquipBar: React.FC<SelfEquipBarProps> = ({
  player,
  selectableEquipSlots,
  selectedEquipSlots,
  onToggleEquip,
}) => (
  <div className="self-equip-strip">
    <div className="equip-slots-group">
      {SLOTS.map(({ slot, label }) => {
        const card = player.equip[slot];
        const canSelect = selectableEquipSlots.includes(slot);
        const isSelected = selectedEquipSlots.includes(slot);
        const cls = [
          'equip-slot-box',
          card ? 'filled' : '',
          canSelect ? 'selectable' : '',
          isSelected ? 'selected' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={slot}
            type="button"
            className={cls}
            disabled={!canSelect}
            title={card ? `${card.name}：${card.desc}` : `空${label}槽`}
            onClick={() => canSelect && onToggleEquip(slot)}
          >
            <span className="equip-slot-tag">{label}</span>
            <span className="equip-slot-val">
              {card ? `${SUIT_SYMBOL[card.suit]}${formatRank(card.rank)} ${card.name}` : '空'}
            </span>
          </button>
        );
      })}
    </div>

    <div className="self-judge-group">
      <span className="judge-label">判定区：</span>
      {player.judgeArea.length === 0 ? (
        <span className="equip-chip">无</span>
      ) : (
        player.judgeArea.map((card) => (
          <span
            key={card.id}
            className={`judge-chip ${card.key === 'shandian' ? 'thunder' : ''}`}
            title={`${card.name}：${card.desc}`}
          >
            {SUIT_SYMBOL[card.suit]}
            {formatRank(card.rank)} {card.name}
          </span>
        ))
      )}
    </div>
  </div>
);
