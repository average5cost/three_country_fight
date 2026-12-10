import React from 'react';
import {
  EDITION_META,
  FACTION_META,
  ROLE_META,
  type DamageFeedbackView,
  type PlayerView,
} from '@sgs/shared';
import { HpBar } from './HpBar.js';

interface SelfHeroCardProps {
  player: PlayerView;
  isResponding?: boolean;
  damageHit?: DamageFeedbackView | null;
  onInspect: () => void;
}

export const SelfHeroCard: React.FC<SelfHeroCardProps> = ({
  player,
  isResponding = false,
  damageHit = null,
  onInspect,
}) => {
  const faction = FACTION_META[player.effectiveFaction];
  const edition = EDITION_META[player.hero.edition];
  const cls = [
    'self-hero-card',
    player.isCurrentTurn ? 'current-turn' : '',
    isResponding ? 'responding' : '',
    !player.alive ? 'dead' : '',
    damageHit ? 'damage-hit' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={cls}
      data-seat-index={player.seatIndex}
      onClick={onInspect}
      title="点击查看武将详细技能说明"
    >
      {damageHit && (
        <div
          key={damageHit.seq}
          className={`damage-float-badge ${damageHit.nature === 'thunder' ? 'thunder' : ''}`}
        >
          -{damageHit.amount}
          {damageHit.nature === 'thunder' ? ' 雷电' : damageHit.isHpLoss ? ' 流失' : ' 体力'}
        </div>
      )}
      <div className="self-hero-top">
        <div className="row-wrap" style={{ gap: 5 }}>
          <span className="badge seat-order-badge">{player.turnOrder}号位</span>
          <span className="badge" style={{ background: faction.color, color: '#fff' }}>
            {faction.name}
          </span>
          <span className="badge" style={{ background: edition.color, color: '#fff' }}>
            {edition.short}
          </span>
          {player.role !== 'duelist' && (
            <span
              className="badge"
              style={{ background: ROLE_META[player.role].color, color: '#fff' }}
            >
              {ROLE_META[player.role].name}
            </span>
          )}
        </div>
        <div className="row-wrap" style={{ gap: 4 }}>
          {isResponding && <span className="badge responding-badge">请响应</span>}
          {player.flipped && (
            <span className="badge" style={{ background: '#5b3c7a', color: '#ebd8ff' }}>
              已翻面
            </span>
          )}
          {player.isCurrentTurn && (
            <span className="badge" style={{ background: 'rgba(201,164,92,0.25)', color: 'var(--gold-bright)' }}>
              当前回合
            </span>
          )}
        </div>
      </div>

      <div className="self-hero-center">
        <div className="self-hero-name">{player.hero.name}</div>
        <div className="self-hero-title">
          {player.hero.title} · {player.nickname || '你'}
        </div>
      </div>

      <div className="self-hero-bottom">
        <HpBar hp={player.hp} maxHp={player.maxHp} />
        <div className="self-hero-meta">
          <span className="hand-ratio-badge">
            手牌 {player.handCount}/{player.handLimit}
          </span>
          <span className="inspect-tip">点击查看详情</span>
        </div>
      </div>
    </button>
  );
};
