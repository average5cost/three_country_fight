import React from 'react';
import type { ClientGameView, DamageFeedbackView, PlayerView } from '@sgs/shared';
import { SeatPanel } from './SeatPanel.js';

interface TableRingProps {
  game: ClientGameView;
  self: PlayerView | undefined;
  targetableSeats: number[];
  selectedTargetSeat: number | null;
  activeDamage: DamageFeedbackView | null;
  onInspectPlayer: (player: PlayerView) => void;
  onPickTargetSeat: (seatIndex: number) => void;
  centerStage: React.ReactNode;
}

export const TableRing: React.FC<TableRingProps> = ({
  game,
  self,
  targetableSeats,
  selectedTargetSeat,
  activeDamage,
  onInspectPlayer,
  onPickTargetSeat,
  centerStage,
}) => {
  const n = game.players.length;
  const v = game.viewerSeat;
  const atOffset = (offset: number) => game.players[(v + offset) % n];

  const respondingSeat = game.pending?.respondingSeat ?? -1;

  const renderSeat = (p: PlayerView, compact = false) => (
    <SeatPanel
      key={p.seatIndex}
      player={p}
      compact={compact}
      isTeammate={game.modeId === 'mode_2v2' && Boolean(self && p.team === self.team)}
      isResponding={respondingSeat === p.seatIndex}
      targetable={targetableSeats.includes(p.seatIndex)}
      targetSelected={selectedTargetSeat === p.seatIndex}
      damageHit={activeDamage?.targetSeat === p.seatIndex ? activeDamage : null}
      onInspectHero={() => onInspectPlayer(p)}
      onSelectTarget={() => onPickTargetSeat(p.seatIndex)}
    />
  );

  // 2人场（1v1）：上 1 + 中舞台 + 下自己
  if (n === 2) {
    return (
      <div className="ring-layout ring-2p">
        <div className="ring-top-single">{renderSeat(atOffset(1))}</div>
        <div className="ring-center-only">{centerStage}</div>
      </div>
    );
  }

  // 4人场（2v2）：上 1 + 左 1 / 中舞台 / 右 1 + 下自己
  if (n === 4) {
    return (
      <div className="ring-layout ring-4p">
        <div className="ring-top-single">{renderSeat(atOffset(2))}</div>
        <div className="ring-middle-flank">
          <div className="ring-side-seat">{renderSeat(atOffset(3))}</div>
          <div className="ring-center-slot">{centerStage}</div>
          <div className="ring-side-seat">{renderSeat(atOffset(1))}</div>
        </div>
      </div>
    );
  }

  // 5人身份场：上 2（左上/右上）+ 中 2（左/右）夹中央舞台 + 下自己
  if (n === 5) {
    return (
      <div className="ring-layout ring-5p">
        <div className="ring-top-pair">
          {renderSeat(atOffset(3))}
          {renderSeat(atOffset(2))}
        </div>
        <div className="ring-middle-flank">
          <div className="ring-side-seat">{renderSeat(atOffset(4))}</div>
          <div className="ring-center-slot">{centerStage}</div>
          <div className="ring-side-seat">{renderSeat(atOffset(1))}</div>
        </div>
      </div>
    );
  }

  // 8人军八身份场：上 3（v+5, v+4, v+3）+ 左 2（v+6 上 / v+7 下）+ 中舞台 + 右 2（v+2 上 / v+1 下）+ 下自己
  if (n === 8) {
    return (
      <div className="ring-layout ring-8p">
        <div className="ring-top-triple">
          {renderSeat(atOffset(5), true)}
          {renderSeat(atOffset(4), true)}
          {renderSeat(atOffset(3), true)}
        </div>
        <div className="ring-middle-flank ring-8p-middle">
          <div className="ring-side-stack">
            {renderSeat(atOffset(6), true)}
            {renderSeat(atOffset(7), true)}
          </div>
          <div className="ring-center-slot">{centerStage}</div>
          <div className="ring-side-stack">
            {renderSeat(atOffset(2), true)}
            {renderSeat(atOffset(1), true)}
          </div>
        </div>
      </div>
    );
  }

  // 兜底
  const others = Array.from({ length: n - 1 }, (_, i) => atOffset(i + 1));
  return (
    <div className="ring-layout">
      <div className="opponents-row multi-seat">{others.map((p) => renderSeat(p, true))}</div>
      <div className="ring-center-only">{centerStage}</div>
    </div>
  );
};
