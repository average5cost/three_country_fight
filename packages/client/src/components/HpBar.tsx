import React from 'react';

interface HpBarProps {
  hp: number;
  maxHp: number;
}

export const HpBar: React.FC<HpBarProps> = ({ hp, maxHp }) => {
  const safeMax = Math.max(1, maxHp);
  const items = Array.from({ length: safeMax }, (_, i) => i < hp);

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {items.map((filled, idx) => (
        <svg
          key={idx}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            d="M12 2C7.2 2 4 5.9 4 10.6c0 5.4 4.9 9.7 8 11.4 3.1-1.7 8-6 8-11.4C20 5.9 16.8 2 12 2z"
            fill={filled ? (hp <= 1 ? '#d94841' : '#35a67c') : 'transparent'}
            stroke={filled ? '#e8f5ee' : '#586964'}
            strokeWidth="1.8"
          />
        </svg>
      ))}
      <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 4 }}>
        {hp}/{maxHp}
      </span>
    </div>
  );
};
