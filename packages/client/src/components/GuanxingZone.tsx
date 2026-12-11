import React from 'react';
import type { Card } from '@sgs/shared';
import { CardView } from './CardView.js';

export type GuanxingZoneKind = 'top' | 'bottom';

export interface DropHint {
  zone: GuanxingZoneKind;
  index: number;
}

interface GuanxingZoneProps {
  zone: GuanxingZoneKind;
  title: string;
  hint: string;
  cards: Card[];
  draggingId: string | null;
  dropHint: DropHint | null;
  onDragStart: (cardId: string) => void;
  onDragEnd: () => void;
  onSetDropHint: (hint: DropHint | null) => void;
  onDropAt: (cardId: string, zone: GuanxingZoneKind, index: number) => void;
  onShift: (cardId: string, zone: GuanxingZoneKind, delta: -1 | 1) => void;
  onToggleZone: (cardId: string, fromZone: GuanxingZoneKind) => void;
}

export const GuanxingZone: React.FC<GuanxingZoneProps> = ({
  zone,
  title,
  hint,
  cards,
  draggingId,
  dropHint,
  onDragStart,
  onDragEnd,
  onSetDropHint,
  onDropAt,
  onShift,
  onToggleZone,
}) => {
  const isZoneDropActive = dropHint?.zone === zone;

  const handleZoneDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    onSetDropHint({ zone, index: cards.length });
  };

  const handleZoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const cid = e.dataTransfer.getData('text/plain') || draggingId;
    if (cid) onDropAt(cid, zone, cards.length);
  };

  return (
    <div
      className={`gx-zone ${isZoneDropActive ? 'drag-over' : ''}`}
      data-gx-zone={zone}
      onDragOver={handleZoneDragOver}
      onDrop={handleZoneDrop}
    >
      <div className="gx-zone-head">
        <span className={`gx-zone-title ${zone}`}>
          {title}（{cards.length} 张）
        </span>
        <span className="gx-zone-hint">{hint}</span>
      </div>

      <div className="gx-cards-row">
        {cards.length === 0 ? (
          <div className="gx-empty-slot">将卡牌拖拽至此，或点击卡牌下方按钮移入</div>
        ) : (
          cards.map((card, idx) => {
            const isTop = zone === 'top';
            const posLabel = isTop
              ? idx === 0
                ? '顶1 · 最先'
                : `顶${idx + 1}`
              : idx === cards.length - 1
                ? '最底 · 底1'
                : `底${cards.length - idx}`;
            const isInsertBefore = dropHint?.zone === zone && dropHint.index === idx;
            const isInsertAfter =
              dropHint?.zone === zone && dropHint.index === idx + 1 && idx === cards.length - 1;

            return (
              <div
                key={card.id}
                className={`gx-slot ${draggingId === card.id ? 'dragging' : ''} ${
                  isInsertBefore ? 'insert-before' : ''
                } ${isInsertAfter ? 'insert-after' : ''}`}
                data-gx-card-id={card.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', card.id);
                  e.dataTransfer.effectAllowed = 'move';
                  onDragStart(card.id);
                }}
                onDragEnd={onDragEnd}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const after = e.clientX - rect.left > rect.width / 2;
                  onSetDropHint({ zone, index: after ? idx + 1 : idx });
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const cid = e.dataTransfer.getData('text/plain') || draggingId;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const after = e.clientX - rect.left > rect.width / 2;
                  if (cid) onDropAt(cid, zone, after ? idx + 1 : idx);
                }}
              >
                <span className={`gx-pos-badge ${isTop && idx === 0 ? 'first' : ''} ${!isTop && idx === cards.length - 1 ? 'deepest' : ''}`}>
                  {posLabel}
                </span>
                <div className="gx-card-shell">
                  <CardView card={card} playable asDiv />
                </div>
                <div className="gx-mini-ops">
                  <button type="button" className="gx-op-btn" disabled={idx === 0} title="左移一位" onClick={() => onShift(card.id, zone, -1)}>←</button>
                  <button type="button" className="gx-op-btn move" title={isTop ? '移至牌堆底' : '移至牌堆顶'} onClick={() => onToggleZone(card.id, zone)}>{isTop ? '↓底' : '↑顶'}</button>
                  <button type="button" className="gx-op-btn" disabled={idx === cards.length - 1} title="右移一位" onClick={() => onShift(card.id, zone, 1)}>→</button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
