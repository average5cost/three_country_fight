import React from 'react';
import { formatRank, SUIT_SYMBOL, type Card } from '@sgs/shared';

interface CardViewProps {
  card: Card;
  playable?: boolean;
  selected?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

const TYPE_LABEL: Record<Card['type'], string> = {
  basic: '基本',
  trick: '锦囊',
  equip: '装备',
};

export const CardView: React.FC<CardViewProps> = ({
  card,
  playable = false,
  selected = false,
  compact = false,
  onClick,
}) => {
  const isRed = card.color === 'red';
  const cls = [
    'sgs-card',
    compact ? 'compact' : '',
    playable ? 'playable' : '',
    selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={cls}
      onClick={onClick}
      disabled={!onClick}
      title={`${card.name}（${SUIT_SYMBOL[card.suit]}${formatRank(card.rank)}）：${card.desc}`}
    >
      <div className="sgs-card-top" style={{ color: isRed ? 'var(--red)' : 'var(--ink)' }}>
        <span className="sgs-card-suit">{SUIT_SYMBOL[card.suit]}</span>
        <span className="sgs-card-rank">{formatRank(card.rank)}</span>
      </div>
      <div className="sgs-card-name">{card.name}</div>
      {!compact && <div className="sgs-card-desc">{card.shortDesc}</div>}
      <div className="sgs-card-type">
        {card.subType === 'trick_delay' ? '延时锦囊' : TYPE_LABEL[card.type]}
      </div>
    </button>
  );
};
