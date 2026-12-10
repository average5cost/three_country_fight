import React from 'react';
import {
  PHASE_LABEL,
  type MulliganView,
  type PendingRequestView,
  type Phase,
  type TableCardView,
} from '@sgs/shared';
import { CardView } from './CardView.js';

interface ResolvingStageProps {
  tableCards: TableCardView[];
  pending: PendingRequestView | null;
  mulligan: MulliganView | null;
  phase: Phase;
  turnNumber: number;
  currentActorName: string;
  onMulliganSwap?: () => void;
  onMulliganConfirm?: () => void;
}

export const ResolvingStage: React.FC<ResolvingStageProps> = ({
  tableCards,
  pending,
  mulligan,
  phase,
  turnNumber,
  currentActorName,
  onMulliganSwap,
  onMulliganConfirm,
}) => {
  const statusText =
    phase === 'mulligan'
      ? '开局手气卡阶段'
      : pending
        ? pending.prompt
        : phase === 'game_over'
          ? '本局已分胜负'
          : `第 ${turnNumber} 回合 · ${currentActorName} · ${PHASE_LABEL[phase]}`;

  return (
    <div className="resolving-stage">
      <div className={`stage-status-banner ${pending ? 'waiting' : ''}`}>{statusText}</div>
      {pending && (
        <div key={pending.id} className="stage-wait-track" aria-hidden="true">
          <div
            className="stage-wait-fill"
            style={{
              animationDuration: `${pending.waitDurationMs ?? 1500}ms`,
            }}
          />
        </div>
      )}

      {phase === 'mulligan' && mulligan ? (
        <div className="mulligan-box">
          <div className="mulligan-tip">
            {mulligan.confirmed
              ? `已保留初始手牌，等待其他玩家确认（剩余 ${mulligan.waitingSeatsCount} 人）...`
              : `查看下方初始手牌，可主动随机换牌（剩余 ${mulligan.remainingSwaps} 次机会）`}
          </div>
          {!mulligan.confirmed && (
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className={`skill-btn ${mulligan.remainingSwaps > 0 ? 'usable' : 'inactive'}`}
                disabled={mulligan.remainingSwaps <= 0}
                onClick={onMulliganSwap}
              >
                换一批手牌（余 {mulligan.remainingSwaps} 次）
              </button>
              <button type="button" className="btn btn-primary" onClick={onMulliganConfirm}>
                保留手牌，开始对局
              </button>
            </div>
          )}
        </div>
      ) : tableCards.length > 0 ? (
        <div className="stage-cards-row">
          {tableCards.map((item) => (
            <div key={item.seq} className="stage-card-slot">
              {item.sourceCards[0] && <CardView card={item.sourceCards[0]} />}
              <div className="stage-card-caption">
                <span>
                  {item.actorName}
                  {item.skillName ? ` · ${item.skillName}` : ''}
                </span>
                <strong style={{ color: 'var(--gold-bright)' }}>
                  【{item.asCardName}】{item.note ? ` ${item.note}` : ''}
                </strong>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="stage-idle-hint">当前无正在生效的牌</div>
      )}
    </div>
  );
};
