import React from 'react';
import {
  EDITION_META,
  FACTION_META,
  SKILL_CATEGORY_LABEL,
  type PlayerView,
  type RuntimeSkillView,
} from '@sgs/shared';
import { HpBar } from './HpBar.js';

interface HeroDetailModalProps {
  player: PlayerView;
  onClose: () => void;
}

const SOURCE_LABEL: Record<RuntimeSkillView['source'], string> = {
  innate: '自带',
  acquired: '组合获得',
  huashen: '化身',
};

export const HeroDetailModal: React.FC<HeroDetailModalProps> = ({ player, onClose }) => {
  const faction = FACTION_META[player.effectiveFaction];
  const edition = EDITION_META[player.hero.edition];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="seat-header" style={{ marginBottom: 12 }}>
          <div className="row-wrap" style={{ gap: 8 }}>
            <span className="badge seat-order-badge">{player.turnOrder}号位</span>
            <span className="badge" style={{ background: faction.color, color: '#fff' }}>
              {faction.name}
            </span>
            <span className="badge" style={{ background: edition.color, color: '#fff' }}>
              {edition.short}
            </span>
            <strong className="seat-hero-name">{player.hero.name}</strong>
            <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              {player.hero.title}
              {player.isAI ? ' · AI' : player.nickname ? ` · ${player.nickname}` : ''}
            </span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="row-wrap" style={{ marginBottom: 14, gap: 14 }}>
          <HpBar hp={player.hp} maxHp={player.maxHp} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            手牌：{player.handCount}（上限 {player.handLimit}）
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {player.activeSkills.map((sk) => (
            <div key={sk.id} className="hero-detail-skill">
              <div className="row-wrap" style={{ gap: 6, marginBottom: 4 }}>
                <strong style={{ color: 'var(--gold-bright)' }}>【{sk.name}】</strong>
                <span className="badge" style={{ background: '#263835', color: 'var(--text-main)' }}>
                  {SKILL_CATEGORY_LABEL[sk.category]}
                </span>
                {sk.source !== 'innate' && (
                  <span className="badge" style={{ background: '#244b7a', color: '#cde4ff' }}>
                    {SOURCE_LABEL[sk.source]}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-main)', lineHeight: 1.55 }}>
                {sk.desc}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
