import React, { useEffect, useRef } from 'react';
import type { GameLogEntry, TableCardView } from '@sgs/shared';
import { CardView } from './CardView.js';

interface ArenaCenterProps {
  tableCards: TableCardView[];
  logs: GameLogEntry[];
}

export const ArenaCenter: React.FC<ArenaCenterProps> = ({ tableCards, logs }) => {
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [logs.length]);

  return (
    <div className="arena-grid">
      <div className="arena-box">
        <div style={{ fontSize: 12, color: 'var(--gold-bright)', fontWeight: 600 }}>
          近期出牌区
        </div>
        {tableCards.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 20 }}>
            等待双方出牌...
          </div>
        ) : (
          <div className="table-cards-strip">
            {tableCards.map((item) => (
              <div key={item.seq} className="table-card-item">
                {item.sourceCards[0] && <CardView card={item.sourceCards[0]} compact />}
                <div>
                  {item.actorName}
                  {item.skillName ? `·${item.skillName}` : ''}
                </div>
                <div style={{ color: 'var(--gold-bright)' }}>
                  【{item.asCardName}】{item.note ? ` ${item.note}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="arena-box">
        <div style={{ fontSize: 12, color: 'var(--gold-bright)', fontWeight: 600 }}>战局日志</div>
        <div className="log-list">
          {logs.map((entry) => (
            <div key={entry.id} className={`log-entry ${entry.level}`}>
              {entry.text}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </div>
    </div>
  );
};
