import React from 'react';
import {
  EDITION_META,
  FACTION_META,
  formatRank,
  MARK_META,
  PUBLIC_ZONE_LABEL,
  SKILL_CATEGORY_LABEL,
  SUIT_SYMBOL,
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

        {Object.keys(player.marks).length > 0 && (
          <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold-bright)' }}>
              当前武将标记
            </div>
            {Object.entries(player.marks).map(([key, count]) => {
              const meta = MARK_META[key];
              const text = meta ? (meta.showCount ? `${meta.label}${count}` : meta.label) : `${key}×${count}`;
              return (
                <div key={key} className="hero-detail-skill" style={{ padding: '6px 10px' }}>
                  <span
                    className="badge"
                    style={{
                      background: 'rgba(12, 18, 17, 0.9)',
                      border: `1px solid ${meta?.color ?? '#c9a45c'}`,
                      color: meta?.color ?? '#f0d394',
                      marginRight: 8,
                    }}
                  >
                    {text}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-main)' }}>
                    {meta?.desc ?? '武将专属标记'}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {Object.keys(player.publicZones).length > 0 && (
          <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold-bright)' }}>
              武将牌上的牌
            </div>
            {Object.entries(player.publicZones).map(([zk, cards]) => (
              <div key={zk} className="row-wrap" style={{ gap: 6 }}>
                <span className="badge" style={{ background: '#263835', color: 'var(--gold-bright)' }}>
                  {PUBLIC_ZONE_LABEL[zk] ?? zk}（{cards.length}）
                </span>
                {cards.map((c) => (
                  <span
                    key={c.id}
                    className="badge"
                    style={{
                      background: '#172724',
                      color: c.color === 'red' ? '#ff9d96' : '#dfe8e6',
                      border: '1px solid rgba(201,164,92,0.35)',
                    }}
                  >
                    {SUIT_SYMBOL[c.suit]}
                    {formatRank(c.rank)}【{c.name}】
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}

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
