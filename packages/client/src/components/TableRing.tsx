import React from 'react';
import type { ClientGameView, DamageFeedbackView, PlayerView } from '@sgs/shared';
import { HeroSeatCard } from './HeroSeatCard.js';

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

  const renderCard = (p: PlayerView) => (
    <HeroSeatCard
      key={p.seatIndex}
      player={p}
      isTeammate={game.modeId === 'mode_2v2' && Boolean(self && p.team === self.team)}
      isResponding={respondingSeat === p.seatIndex}
      targetable={targetableSeats.includes(p.seatIndex)}
      targetSelected={selectedTargetSeat === p.seatIndex}
      damageHit={activeDamage?.targetSeat === p.seatIndex ? activeDamage : null}
      onInspectHero={() => onInspectPlayer(p)}
      onSelectTarget={() => onPickTargetSeat(p.seatIndex)}
    />
  );

  // 2人场（1v1）：正上 1 + 中央舞台
  if (n === 2) {
    return (
      <div className="arch-table">
        <div className="arch-top-row">{renderCard(atOffset(1))}</div>
        <div className="arch-center-wrap">{centerStage}</div>
      </div>
    );
  }

  // 4人场（2v2）：上 1（对家）+ 左 1 / 中央舞台 / 右 1
  if (n === 4) {
    return (
      <div className="arch-table">
        <div className="arch-top-row">{renderCard(atOffset(2))}</div>
        <div className="arch-mid-row">
          {renderCard(atOffset(3))}
          <div className="arch-center-slot">{centerStage}</div>
          {renderCard(atOffset(1))}
        </div>
      </div>
    );
  }

  // 5人身份场：上 2 + 左 1 / 中央舞台 / 右 1
  if (n === 5) {
    return (
      <div className="arch-table">
        <div className="arch-top-row arch-gap-wide">
          {renderCard(atOffset(3))}
          {renderCard(atOffset(2))}
        </div>
        <div className="arch-mid-row">
          {renderCard(atOffset(4))}
          <div className="arch-center-slot">{centerStage}</div>
          {renderCard(atOffset(1))}
        </div>
      </div>
    );
  }

  // 8人军八经典拱形：上 5（v+6, v+5, v+4, v+3, v+2）+ 左 1（v+7） / 中央大舞台 / 右 1（v+1）
  if (n === 8) {
    return (
      <div className="arch-table">
        <div className="arch-top-row arch-top-5">
          {renderCard(atOffset(6))}
          {renderCard(atOffset(5))}
          {renderCard(atOffset(4))}
          {renderCard(atOffset(3))}
          {renderCard(atOffset(2))}
        </div>
        <div className="arch-mid-row">
          {renderCard(atOffset(7))}
          <div className="arch-center-slot">{centerStage}</div>
          {renderCard(atOffset(1))}
        </div>
      </div>
    );
  }

  const others = Array.from({ length: n - 1 }, (_, i) => atOffset(i + 1));
  return (
    <div className="arch-table">
      <div className="arch-top-row">{others.map(renderCard)}</div>
      <div className="arch-center-wrap">{centerStage}</div>
    </div>
  );
};
