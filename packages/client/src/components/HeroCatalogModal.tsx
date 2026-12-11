import React, { useState } from 'react';
import {
  EDITION_META,
  FACTION_META,
  SKILL_CATEGORY_LABEL,
  type Faction,
  type HeroDetailView,
  type HeroEdition,
} from '@sgs/shared';

interface HeroCatalogModalProps {
  heroes: HeroDetailView[];
  onClose: () => void;
}

export const HeroCatalogModal: React.FC<HeroCatalogModalProps> = ({ heroes, onClose }) => {
  const [factionFilter, setFactionFilter] = useState<'all' | Faction>('all');
  const [editionFilter, setEditionFilter] = useState<'all' | HeroEdition>('all');

  const filtered = heroes.filter((h) => {
    if (factionFilter !== 'all' && h.faction !== factionFilter) return false;
    if (editionFilter !== 'all' && h.edition !== editionFilter) return false;
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="seat-header" style={{ marginBottom: 12 }}>
          <h3 className="panel-title" style={{ margin: 0 }}>
            武将图鉴（标 / 界 / 扩展包，共 {heroes.length} 名）
          </h3>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="row-wrap" style={{ marginBottom: 12 }}>
          {(['all', 'wei', 'shu', 'wu', 'qun'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`btn btn-sm ${factionFilter === f ? 'btn-primary' : ''}`}
              onClick={() => setFactionFilter(f)}
            >
              {f === 'all' ? '全部势力' : FACTION_META[f].name}
            </button>
          ))}
          <span style={{ width: 12 }} />
          {(['all', 'std', 'limit', 'feng', 'huo', 'lin', 'shan', 'yin', 'lei', 'yj2011', 'sp'] as const).map((e) => (
            <button
              key={e}
              type="button"
              className={`btn btn-sm ${editionFilter === e ? 'btn-primary' : ''}`}
              onClick={() => setEditionFilter(e)}
            >
              {e === 'all' ? '全部扩展' : EDITION_META[e].short}
            </button>
          ))}
        </div>

        <div className="draft-grid" style={{ maxHeight: '62vh', overflowY: 'auto' }}>
          {filtered.map((h) => (
            <div key={h.id} className="hero-card">
              <div>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <span className="badge" style={{ background: FACTION_META[h.faction].color, color: '#fff' }}>
                    {FACTION_META[h.faction].name}
                  </span>
                  <span className="badge" style={{ background: EDITION_META[h.edition].color, color: '#fff' }}>
                    {EDITION_META[h.edition].short}
                  </span>
                  <strong>{h.name}</strong>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    {h.maxHp} 血 · {h.title}
                  </span>
                </div>
                {h.skills.map((sk) => (
                  <div key={sk.id} className="hero-skill-item">
                    <strong>【{sk.name}】</strong>
                    {sk.category !== 'normal' ? `(${SKILL_CATEGORY_LABEL[sk.category]}) ` : ''}
                    {sk.desc}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
