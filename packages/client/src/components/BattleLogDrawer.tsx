import React, { useEffect, useRef } from 'react';
import type { GameLogEntry } from '@sgs/shared';

interface BattleLogDrawerProps {
  open: boolean;
  logs: GameLogEntry[];
  onClose: () => void;
}

export const BattleLogDrawer: React.FC<BattleLogDrawerProps> = ({ open, logs, onClose }) => {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, logs.length]);

  if (!open) return null;

  return (
    <aside className="log-drawer" aria-label="战局日志">
      <div className="seat-header" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border-gold)' }}>
        <strong style={{ color: 'var(--gold-bright)', fontSize: 15 }}>战局日志</strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          收起
        </button>
      </div>
      <div className="log-drawer-body">
        {logs.map((entry) => (
          <div key={entry.id} className={`log-entry ${entry.level}`}>
            {entry.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </aside>
  );
};
