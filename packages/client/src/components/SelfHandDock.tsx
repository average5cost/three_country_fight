import React, { useRef } from 'react';
import type { Card } from '@sgs/shared';
import { CardView } from './CardView.js';

interface SelfHandDockProps {
  cards: Card[];
  selectableHandIds: string[];
  selectedHandIds: string[];
  onCardClick: (cardId: string) => void;
}

export const SelfHandDock: React.FC<SelfHandDockProps> = ({
  cards,
  selectableHandIds,
  selectedHandIds,
  onCardClick,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByDelta = (delta: number) => {
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const dense = cards.length > 7;

  return (
    <div className="hand-tray-wrap">
      <button
        type="button"
        className="hand-scroll-btn"
        aria-label="向左查看手牌"
        title="向左滚动手牌"
        onClick={() => scrollByDelta(-240)}
      >
        ‹
      </button>

      <div
        ref={scrollerRef}
        className={`hand-scroller ${dense ? 'dense' : ''}`}
        onWheel={handleWheel}
      >
        {cards.length > 0 ? (
          cards.map((card) => {
            const playable = selectableHandIds.includes(card.id);
            const selected = selectedHandIds.includes(card.id);
            return (
              <CardView
                key={card.id}
                card={card}
                playable={playable}
                selected={selected}
                onClick={playable ? () => onCardClick(card.id) : undefined}
              />
            );
          })
        ) : (
          <span style={{ color: 'var(--text-muted)', fontSize: 13, paddingLeft: 12 }}>
            当前无手牌
          </span>
        )}
      </div>

      <button
        type="button"
        className="hand-scroll-btn"
        aria-label="向右查看手牌"
        title="向右滚动手牌"
        onClick={() => scrollByDelta(240)}
      >
        ›
      </button>
    </div>
  );
};
