import React from 'react';
import {
  formatRank,
  SUIT_NAME,
  SUIT_SYMBOL,
  type ClientAction,
  type PendingRequestView,
} from '@sgs/shared';
import { GuanxingModal } from './GuanxingModal.js';

interface PendingModalProps {
  pending: PendingRequestView;
  onRespond: (action: Extract<ClientAction, { type: 'RESPOND' }>) => void;
}

const MODAL_TYPES = new Set<PendingRequestView['type']>([
  'confirm_skill',
  'choose_target_card',
  'choose_suit',
  'choose_option',
  'arrange_deck',
]);

export function isModalPending(pending: PendingRequestView | null): boolean {
  return Boolean(pending && pending.isForViewer && MODAL_TYPES.has(pending.type));
}

export const PendingModal: React.FC<PendingModalProps> = ({ pending, onRespond }) => {
  if (!isModalPending(pending)) return null;
  if (pending.type === 'arrange_deck') {
    return <GuanxingModal pending={pending} onRespond={onRespond} />;
  }

  const base = { type: 'RESPOND' as const, requestId: pending.id };

  return (
    <div className="modal-backdrop">
      <div className="modal-box">
        <h3 className="panel-title">
          {pending.skillName ? `【${pending.skillName}】` : '结算选择'}
        </h3>
        <p style={{ margin: '0 0 16px', color: 'var(--text-main)' }}>{pending.prompt}</p>

        {pending.type === 'confirm_skill' && (
          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn"
              onClick={() => onRespond({ ...base, accepted: false, cancel: true })}
            >
              不发动
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onRespond({ ...base, accepted: true })}
            >
              确认发动
            </button>
          </div>
        )}

        {pending.type === 'choose_target_card' && (
          <div className="row-wrap">
            {(pending.targetCardOptions ?? []).map((opt, idx) => (
              <button
                key={`${opt.zone}_${idx}`}
                type="button"
                className="btn"
                onClick={() =>
                  onRespond({
                    ...base,
                    targetZone: opt.zone,
                    targetHandIndex: opt.index,
                  })
                }
              >
                {opt.card
                  ? `${opt.label}（${SUIT_SYMBOL[opt.card.suit]}${formatRank(opt.card.rank)}）`
                  : opt.label}
              </button>
            ))}
          </div>
        )}

        {pending.type === 'choose_suit' && (
          <div className="row-wrap">
            {(pending.suits ?? ['spade', 'heart', 'club', 'diamond']).map((suit) => {
              const isRed = suit === 'heart' || suit === 'diamond';
              return (
                <button
                  key={suit}
                  type="button"
                  className="btn"
                  style={{ color: isRed ? '#f58b84' : 'var(--text-main)' }}
                  onClick={() => onRespond({ ...base, suit })}
                >
                  {SUIT_SYMBOL[suit]} {SUIT_NAME[suit]}
                </button>
              );
            })}
          </div>
        )}

        {pending.type === 'choose_option' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(pending.options ?? []).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="option-card"
                onClick={() => onRespond({ ...base, optionId: opt.id })}
              >
                <div style={{ fontWeight: 600, color: 'var(--gold-bright)' }}>{opt.label}</div>
                {opt.desc && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {opt.desc}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
