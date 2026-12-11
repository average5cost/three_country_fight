import React, { useEffect, useState } from 'react';
import {
  PHASE_LABEL,
  type ClientAction,
  type ClientGameView,
  type DamageFeedbackView,
  type PlayerView,
} from '@sgs/shared';
import { ActionArrowOverlay } from '../components/ActionArrowOverlay.js';
import { BattleLogDrawer } from '../components/BattleLogDrawer.js';
import { HeroDetailModal } from '../components/HeroDetailModal.js';
import { HeroSeatCard } from '../components/HeroSeatCard.js';
import { PendingModal } from '../components/PendingModal.js';
import { ResolvingStage } from '../components/ResolvingStage.js';
import { SelfEquipBar } from '../components/SelfEquipBar.js';
import { SelfHandDock } from '../components/SelfHandDock.js';
import { SelfOpsBar } from '../components/SelfOpsBar.js';
import { SelfSkillColumn } from '../components/SelfSkillColumn.js';
import { TableRing } from '../components/TableRing.js';
import { useGameInteraction } from '../hooks/useGameInteraction.js';

interface GamePageProps {
  game: ClientGameView;
  onAction: (action: ClientAction) => void;
  onRestart: () => void;
  onOpenCatalog: () => void;
  onLeave: () => void;
}

export const GamePage: React.FC<GamePageProps> = ({
  game,
  onAction,
  onRestart,
  onOpenCatalog,
  onLeave,
}) => {
  const ui = useGameInteraction(game, onAction);
  const [inspectedPlayer, setInspectedPlayer] = useState<PlayerView | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [activeDamage, setActiveDamage] = useState<DamageFeedbackView | null>(null);
  const self = game.players[game.viewerSeat];
  const currentActor = game.players[game.currentSeat];

  useEffect(() => {
    if (!game.lastDamage) return;
    setActiveDamage(game.lastDamage);
    const timer = setTimeout(() => {
      setActiveDamage((cur) => (cur?.seq === game.lastDamage?.seq ? null : cur));
    }, 1200);
    return () => clearTimeout(timer);
  }, [game.lastDamage?.seq]);
  const pickingCardName = ui.pickingTargetForCardId
    ? (self?.hand.find((c) => c.id === ui.pickingTargetForCardId)?.name ?? null)
    : null;
  const targetableSeats = ui.pickingTargetForCardId
    ? (ui.legal?.cardValidTargets[ui.pickingTargetForCardId] ?? [])
    : ui.activeSkill && ui.activeSkill.needsTarget && ui.activeSkill.validTargetSeats.length > 1
      ? ui.activeSkill.validTargetSeats
      : ui.activeConvert &&
          !ui.isBarPending &&
          ui.activeConvert.needsTarget &&
          (ui.activeConvert.validTargetSeats?.length ?? 0) > 1
        ? (ui.activeConvert.validTargetSeats ?? [])
        : [];

  const handleConfirmSkill = () => {
    if (ui.activeSkill) {
      onAction({
        type: 'USE_ACTIVE_SKILL',
        skillId: ui.activeSkill.skillId,
        handCardIds: ui.selectedHandIds,
        equipSlots: ui.selectedEquipSlots,
        targetSeat: ui.selectedTargetSeat ?? ui.activeSkill.validTargetSeats[0],
      });
      ui.resetSelection();
    } else if (ui.activeConvert) {
      onAction({
        type: 'PLAY_CONVERTED_CARD',
        skillId: ui.activeConvert.skillId,
        asCardKey: ui.activeConvert.asCardKey,
        handCardIds: ui.selectedHandIds,
        equipSlots: ui.selectedEquipSlots,
        targetSeat: ui.selectedTargetSeat ?? ui.activeConvert.validTargetSeats?.[0],
      });
      ui.resetSelection();
    }
  };

  const handleConfirmPending = () => {
    if (!game.pending) return;
    onAction({
      type: 'RESPOND',
      requestId: game.pending.id,
      handCardIds: ui.selectedHandIds,
      equipSlots: ui.selectedEquipSlots,
      skillId: ui.activeConvert?.skillId,
    });
  };

  return (
    <div className="game-shell">
      <div className="top-bar">
        <div className="row-wrap" style={{ gap: 12 }}>
          <strong style={{ color: 'var(--gold-bright)', fontFamily: 'var(--font-serif)', fontSize: 18 }}>
            三国杀 · 极简版
          </strong>
          <span className="badge" style={{ background: '#223632', color: 'var(--gold-bright)' }}>
            第 {game.turnNumber} 回合 · {PHASE_LABEL[game.phase]}
          </span>
          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
            牌堆 {game.deckCount} · 弃牌 {game.discardCount} · 房号 {game.roomId}
          </span>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className={`btn btn-sm ${logOpen ? 'btn-primary' : ''}`}
            onClick={() => setLogOpen((v) => !v)}
          >
            战局日志{logOpen ? '（已开）' : ''}
          </button>
          <button type="button" className="btn btn-sm" onClick={onOpenCatalog}>
            武将图鉴
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLeave}>
            返回大厅
          </button>
        </div>
      </div>

      {game.phase === 'game_over' && (
        <div className="game-over-banner">
          <strong style={{ color: 'var(--gold-bright)', fontSize: 16 }}>
            {game.winnerText ?? '对局结束'}
          </strong>
          <button type="button" className="btn btn-primary btn-sm" onClick={onRestart}>
            再来一局（重新选将）
          </button>
        </div>
      )}

      <TableRing
        game={game}
        self={self}
        targetableSeats={targetableSeats}
        selectedTargetSeat={ui.selectedTargetSeat}
        activeDamage={activeDamage}
        onInspectPlayer={(p) => setInspectedPlayer(p)}
        onPickTargetSeat={(seatIdx) => {
          if (ui.pickingTargetForCardId) {
            onAction({
              type: 'PLAY_CARD',
              cardId: ui.pickingTargetForCardId,
              targetSeat: seatIdx,
            });
            ui.setPickingTargetForCardId(null);
          } else {
            ui.setSelectedTargetSeat(seatIdx);
          }
        }}
        centerStage={
          <ResolvingStage
            tableCards={game.tableCards}
            pending={game.pending}
            mulligan={game.mulligan}
            phase={game.phase}
            turnNumber={game.turnNumber}
            currentActorName={currentActor?.name ?? ''}
            onMulliganSwap={() => onAction({ type: 'MULLIGAN_SWAP' })}
            onMulliganConfirm={() => onAction({ type: 'MULLIGAN_CONFIRM' })}
          />
        }
      />

      {self && (
        <div className="bottom-dock-wrapper">
          {/* 上方：武器/防具/马匹/判定区 + 确认/结束出牌操作条 */}
          <div className="self-top-controls">
            <SelfEquipBar
              player={self}
              selectableEquipSlots={ui.selectableEquipSlots}
              selectedEquipSlots={ui.selectedEquipSlots}
              onToggleEquip={ui.toggleEquipSlot}
            />
            <SelfOpsBar
              self={self}
              legal={ui.legal}
              pending={game.pending}
              isBarPending={ui.isBarPending}
              activeSkill={ui.activeSkill}
              activeConvert={ui.activeConvert}
              pickingTargetCardName={pickingCardName}
              selectedTargetSeat={ui.selectedTargetSeat}
              selectedHandIds={ui.selectedHandIds}
              selectedEquipSlots={ui.selectedEquipSlots}
              onConfirmSkill={handleConfirmSkill}
              onConfirmPending={handleConfirmPending}
              onCancelPending={() =>
                game.pending &&
                onAction({ type: 'RESPOND', requestId: game.pending.id, cancel: true })
              }
              onCancelSelection={ui.resetSelection}
              onEndPlayPhase={() => onAction({ type: 'END_PLAY_PHASE' })}
            />
          </div>

          {/* 下方经典三国杀控制台：宽手牌区 + 紧贴武将左侧的竖排技能 + 与全场等尺寸的自己武将卡 */}
          <div className="bottom-console-classic">
            <SelfHandDock
              cards={self.hand}
              selectableHandIds={ui.selectableHandIds}
              selectedHandIds={ui.selectedHandIds}
              onCardClick={ui.toggleHandCard}
            />
            <SelfSkillColumn
              self={self}
              legal={ui.legal}
              pending={game.pending}
              isBarPending={ui.isBarPending}
              activeSkill={ui.activeSkill}
              activeConvert={ui.activeConvert}
              onToggleActiveSkill={ui.selectActiveSkill}
              onToggleConvertSkill={ui.selectConvertSkill}
            />
            <HeroSeatCard
              player={self}
              isSelf
              isResponding={game.pending?.respondingSeat === self.seatIndex}
              damageHit={activeDamage?.targetSeat === self.seatIndex ? activeDamage : null}
              onInspectHero={() => setInspectedPlayer(self)}
            />
          </div>
        </div>
      )}

      {activeDamage?.targetSeat === game.viewerSeat && (
        <div key={activeDamage.seq} className="self-damage-vignette" />
      )}
      <ActionArrowOverlay activeArrow={game.activeArrow} hasPending={Boolean(game.pending)} />
      <BattleLogDrawer open={logOpen} logs={game.logs} onClose={() => setLogOpen(false)} />

      {game.pending && (
        <PendingModal pending={game.pending} onRespond={(act) => onAction(act)} />
      )}
      {inspectedPlayer && (
        <HeroDetailModal player={inspectedPlayer} onClose={() => setInspectedPlayer(null)} />
      )}
    </div>
  );
};
