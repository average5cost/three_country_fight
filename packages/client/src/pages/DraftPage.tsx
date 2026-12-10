import React, { useState } from 'react';
import {
  DRAFT_MODE_META,
  EDITION_META,
  FACTION_META,
  ROLE_META,
  SKILL_CATEGORY_LABEL,
  type DraftStateView,
  type Faction,
  type HeroDetailView,
} from '@sgs/shared';

interface DraftPageProps {
  draft: DraftStateView;
  onReroll: (slotIndex: number) => void;
  onSelectHero: (heroId: string) => void;
  onLeave: () => void;
}

const HeroInfoBlock: React.FC<{ hero: HeroDetailView }> = ({ hero }) => (
  <div>
    <div className="row-wrap" style={{ gap: 6 }}>
      <span className="badge" style={{ background: FACTION_META[hero.faction].color, color: '#fff' }}>
        {FACTION_META[hero.faction].name}
      </span>
      <span className="badge" style={{ background: EDITION_META[hero.edition].color, color: '#fff' }}>
        {EDITION_META[hero.edition].short}
      </span>
      <strong style={{ fontSize: 16, fontFamily: 'var(--font-serif)', color: 'var(--gold-bright)' }}>
        {hero.name}
      </strong>
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{hero.maxHp} 血</span>
    </div>
    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{hero.title}</div>
    {hero.skills.map((sk) => (
      <div key={sk.id} className="hero-skill-item">
        <strong>【{sk.name}】</strong>
        {sk.category !== 'normal' ? `(${SKILL_CATEGORY_LABEL[sk.category]}) ` : ''}
        {sk.desc}
      </div>
    ))}
  </div>
);

export const DraftPage: React.FC<DraftPageProps> = ({
  draft,
  onReroll,
  onSelectHero,
  onLeave,
}) => {
  const [factionFilter, setFactionFilter] = useState<'all' | Faction>('all');
  const [packFilter, setPackFilter] = useState<'all' | 'std' | 'limit' | 'lords'>('all');
  const modeMeta = DRAFT_MODE_META[draft.draftMode];
  const freeHeroes = draft.allHeroes.filter((h) => {
    if (factionFilter !== 'all' && h.faction !== factionFilter) return false;
    if (packFilter === 'std' && h.edition !== 'std') return false;
    if (packFilter === 'limit' && h.edition !== 'limit') return false;
    if (packFilter === 'lords' && (h.edition === 'std' || h.edition === 'limit')) return false;
    return true;
  });

  const lordSeat = draft.seats.find((s) => s.role === 'lord');
  const showRoleBanner = draft.viewerRole !== 'duelist';

  return (
    <div className="page-container">
      <header className="hero-header">
        <div>
          <h1 className="title-serif">选将阶段 · {modeMeta.name}</h1>
          <p className="subtitle">
            房间号 {draft.roomId} · {modeMeta.desc}
            {draft.draftMode !== 'free_pick' && ` · 备用将池余 ${draft.remainingPoolCount} 名`}
          </p>
        </div>
        <div className="row-wrap">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLeave}>
            退出
          </button>
        </div>
      </header>

      <section className="panel" style={{ padding: '12px 16px' }}>
        <div className="seat-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="row-wrap" style={{ gap: 10 }}>
            <span className="badge seat-order-badge">
              你是 {draft.viewerTurnOrder} 号位{draft.viewerTurnOrder === 1 ? '（先手）' : ''} / 共 {draft.totalSeats} 人
            </span>
            {showRoleBanner && (
              <span
                className="badge"
                style={{
                  background: ROLE_META[draft.viewerRole].color,
                  color: '#fff',
                  fontSize: 13,
                  padding: '3px 10px',
                }}
              >
                你的身份：{ROLE_META[draft.viewerRole].name}
                {draft.viewerRole === 'lord' ? '（体力上限 +1）' : ''}
              </span>
            )}
            {lordSeat && draft.viewerRole !== 'lord' && (
              <span style={{ fontSize: 13, color: 'var(--gold-bright)' }}>
                1 号位主公：{lordSeat.chosenHeroName ? `【${lordSeat.chosenHeroName}】` : '选将中...'}
              </span>
            )}
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            {draft.seats.map((s) => (
              <span
                key={s.seatIndex}
                className="badge"
                style={{
                  background: s.confirmed ? '#215442' : '#3d3320',
                  color: s.confirmed ? '#9ff0ce' : '#f0d394',
                }}
              >
                {s.turnOrder}号位{s.roleVisible && s.role !== 'duelist' ? `(${ROLE_META[s.role].name})` : ''}
                {s.seatIndex === draft.viewerSeat ? '[你]' : ''}：
                {s.confirmed ? (s.chosenHeroName ? s.chosenHeroName : '已锁定') : '选将中'}
              </span>
            ))}
          </div>
        </div>
      </section>

      {draft.draftMode !== 'free_pick' ? (
        <div className="draft-grid">
          {draft.slots.map((slot) => (
            <div
              key={slot.slotIndex}
              className={`hero-card ${draft.selectedHeroId === slot.hero.id ? 'selected' : ''}`}
            >
              <HeroInfoBlock hero={slot.hero} />
              <div className="row-wrap" style={{ justifyContent: 'space-between', marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!slot.canReroll}
                  onClick={() => onReroll(slot.slotIndex)}
                >
                  刷新换将（余 {slot.rerollsLeft}）
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={draft.confirmed}
                  onClick={() => onSelectHero(slot.hero.id)}
                >
                  选此将出战
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="row-wrap" style={{ marginBottom: 14 }}>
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
            <span style={{ width: 10 }} />
            {(
              [
                ['all', '全部将池'],
                ['std', '标准包(25)'],
                ['limit', '界限突破(25)'],
                ['lords', '经典主公(6)'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`btn btn-sm ${packFilter === k ? 'btn-primary' : ''}`}
                onClick={() => setPackFilter(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="draft-grid">
            {freeHeroes.map((hero) => (
              <div
                key={hero.id}
                className={`hero-card ${draft.selectedHeroId === hero.id ? 'selected' : ''}`}
              >
                <HeroInfoBlock hero={hero} />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: 8 }}
                  disabled={draft.confirmed}
                  onClick={() => onSelectHero(hero.id)}
                >
                  选此将出战
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
