import React, { useEffect, useMemo, useState } from 'react';
import type { ClientAction, PendingRequestView } from '@sgs/shared';
import { GuanxingZone, type DropHint, type GuanxingZoneKind } from './GuanxingZone.js';

interface GuanxingModalProps {
  pending: PendingRequestView;
  onRespond: (action: Extract<ClientAction, { type: 'RESPOND' }>) => void;
}

export const GuanxingModal: React.FC<GuanxingModalProps> = ({ pending, onRespond }) => {
  const cards = pending.arrangeCards ?? [];
  const meta = pending.arrangeMeta;
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const [topIds, setTopIds] = useState<string[]>(() => cards.map((c) => c.id));
  const [bottomIds, setBottomIds] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<DropHint | null>(null);

  useEffect(() => {
    setTopIds((pending.arrangeCards ?? []).map((c) => c.id));
    setBottomIds([]);
    setDraggingId(null);
    setDropHint(null);
  }, [pending.id]);

  const moveCard = (cardId: string, targetZone: GuanxingZoneKind, rawIndex: number) => {
    const inTop = topIds.indexOf(cardId);
    const inBottom = bottomIds.indexOf(cardId);
    const fromZone: GuanxingZoneKind | null = inTop !== -1 ? 'top' : inBottom !== -1 ? 'bottom' : null;
    if (!fromZone) return;

    const nextTop = topIds.filter((id) => id !== cardId);
    const nextBottom = bottomIds.filter((id) => id !== cardId);
    let insertAt = rawIndex;
    if (fromZone === targetZone) {
      const prevIdx = fromZone === 'top' ? inTop : inBottom;
      if (prevIdx < insertAt) insertAt -= 1;
    }

    const dest = targetZone === 'top' ? nextTop : nextBottom;
    const clamped = Math.max(0, Math.min(dest.length, insertAt));
    dest.splice(clamped, 0, cardId);
    setTopIds(nextTop);
    setBottomIds(nextBottom);
    setDraggingId(null);
    setDropHint(null);
  };

  const shiftCard = (cardId: string, zone: GuanxingZoneKind, delta: -1 | 1) => {
    const list = zone === 'top' ? [...topIds] : [...bottomIds];
    const idx = list.indexOf(cardId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= list.length) return;
    [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
    if (zone === 'top') setTopIds(list);
    else setBottomIds(list);
  };

  const toggleZone = (cardId: string, fromZone: GuanxingZoneKind) => {
    if (fromZone === 'top') {
      setTopIds((prev) => prev.filter((id) => id !== cardId));
      setBottomIds((prev) => [...prev, cardId]);
    } else {
      setBottomIds((prev) => prev.filter((id) => id !== cardId));
      setTopIds((prev) => [...prev, cardId]);
    }
  };

  const topCards = topIds.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const bottomCards = bottomIds.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const willTriggerEndGuanxing = Boolean(meta?.canRepeatOnAllBottom && meta.phase === 'prepare' && topIds.length === 0);

  return (
    <div className="modal-backdrop">
      <div className="modal-box gx-modal">
        <div className="gx-header">
          <h3 className="panel-title">【{pending.skillName ?? '观星'}】牌堆排序</h3>
          <span className="gx-meta-pill">
            存活 {meta?.aliveCount ?? '-'} 人 · 观牌 {cards.length} 张
          </span>
        </div>

        <p className="gx-sub">{pending.prompt}</p>

        {meta && meta.judgeHints.length > 0 && (
          <div className="gx-judge-banner">
            ⚠️ 你的判定区待结算：{meta.judgeHints.join(' → ')}（顶1 将作为首张判定牌）
          </div>
        )}

        <div className="gx-zones">
          <GuanxingZone
            zone="top"
            title="▲ 牌堆顶"
            hint="从左到右：顶1 最先判定 / 最先摸到"
            cards={topCards}
            draggingId={draggingId}
            dropHint={dropHint}
            onDragStart={setDraggingId}
            onDragEnd={() => { setDraggingId(null); setDropHint(null); }}
            onSetDropHint={setDropHint}
            onDropAt={moveCard}
            onShift={shiftCard}
            onToggleZone={toggleZone}
          />
          <GuanxingZone
            zone="bottom"
            title="▼ 牌堆底"
            hint="从左到右：较靠上 → 最右为最底（底1，自底摸牌最先摸到）"
            cards={bottomCards}
            draggingId={draggingId}
            dropHint={dropHint}
            onDragStart={setDraggingId}
            onDragEnd={() => { setDraggingId(null); setDropHint(null); }}
            onSetDropHint={setDropHint}
            onDropAt={moveCard}
            onShift={shiftCard}
            onToggleZone={toggleZone}
          />
        </div>

        <div className="gx-footer">
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={() => { setTopIds(cards.map((c) => c.id)); setBottomIds([]); }}>全部置顶</button>
            <button type="button" className="btn btn-sm" onClick={() => { setTopIds([]); setBottomIds(cards.map((c) => c.id)); }}>全部沉底</button>
          </div>
          <div className="gx-confirm-group">
            {willTriggerEndGuanxing && (
              <span className="gx-bonus-tag">全部沉底：结束阶段可再观星</span>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                onRespond({
                  type: 'RESPOND',
                  requestId: pending.id,
                  topCardIds: topIds,
                  bottomCardIds: bottomIds,
                })
              }
            >
              确认观星（顶 {topIds.length} · 底 {bottomIds.length}）
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
