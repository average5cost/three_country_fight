import React from 'react';
import {
  EDITION_META,
  FACTION_META,
  formatRank,
  MARK_META,
  ROLE_META,
  SUIT_SYMBOL,
  type DamageFeedbackView,
  type PlayerView,
  type PlayerRole,
} from '@sgs/shared';

interface HeroSeatCardProps {
  player: PlayerView;
  isSelf?: boolean;
  isTeammate?: boolean;
  isResponding?: boolean;
  targetable?: boolean;
  targetSelected?: boolean;
  damageHit?: DamageFeedbackView | null;
  onSelectTarget?: () => void;
  onInspectHero?: () => void;
}

const ROLE_SHORT: Record<PlayerRole, string> = {
  duelist: '斗',
  team_a: '暖',
  team_b: '冷',
  lord: '主',
  loyalist: '忠',
  rebel: '反',
  renegade: '内',
};

export const HeroSeatCard: React.FC<HeroSeatCardProps> = ({
  player,
  isSelf = false,
  isTeammate = false,
  isResponding = false,
  targetable = false,
  targetSelected = false,
  damageHit = null,
  onSelectTarget,
  onInspectHero,
}) => {
  const faction = FACTION_META[player.effectiveFaction];
  const edition = EDITION_META[player.hero.edition];
  const roleShort = player.roleVisible ? ROLE_SHORT[player.role] : '?';
  const roleColor = player.roleVisible ? ROLE_META[player.role].color : '#424e4c';
  const equips = [
    player.equip.weapon,
    player.equip.armor,
    player.equip.horsePlus,
    player.equip.horseMinus,
  ].filter(Boolean);
  const markEntries = Object.entries(player.marks).filter(([, count]) => count > 0);

  const cls = [
    'u-hero-card',
    player.isCurrentTurn ? 'current-turn' : '',
    isResponding ? 'responding' : '',
    targetable ? 'targetable' : '',
    targetSelected ? 'target-selected' : '',
    !player.alive ? 'dead' : '',
    damageHit ? 'damage-hit' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleClick = () => {
    if (targetable && onSelectTarget) onSelectTarget();
    else if (onInspectHero) onInspectHero();
  };

  return (
    <div className="u-hero-slot">
      <button
        type="button"
        className={cls}
        data-seat-index={player.seatIndex}
        onClick={handleClick}
        title={targetable ? `点击指定 ${player.hero.name}` : `点击查看 ${player.hero.name} 详细技能`}
      >
        {damageHit && (
          <div
            key={damageHit.seq}
            className={`damage-float-badge ${damageHit.nature === 'thunder' ? 'thunder' : ''}`}
          >
            -{damageHit.amount}
          </div>
        )}

        {/* 左侧竖条：势力 + 竖排武将名 + 体力勾玉 + 手牌张数 */}
        <div className="u-hero-rail">
          <span className="u-faction-sq" style={{ background: faction.color }}>
            {faction.name}
          </span>
          <span className="u-vertical-name">{player.hero.name}</span>
          <div className="u-hp-col" title={`体力 ${player.hp}/${player.maxHp}`}>
            {player.maxHp <= 5 ? (
              Array.from({ length: Math.max(1, player.maxHp) }, (_, i) => (
                <span
                  key={i}
                  className={`u-hp-dot ${i < player.hp ? (player.hp <= 1 ? 'low' : 'ok') : 'empty'}`}
                />
              ))
            ) : (
              <span className="u-hp-num">
                {player.hp}/{player.maxHp}
              </span>
            )}
          </div>
          <span className="u-hand-badge" title={`当前手牌 ${player.handCount} 张`}>
            {player.handCount}
          </span>
        </div>

        {/* 主体卡面（预留 3:4 竖版构图，暂不渲染立绘模型） */}
        <div className="u-hero-body">
          <div className="u-body-top">
            <span className="u-edition-pill" style={{ background: edition.color }}>
              {edition.short}
            </span>
            {player.role !== 'duelist' && (
              <span className="u-role-seal" style={{ background: roleColor }}>
                {roleShort}
              </span>
            )}
          </div>

          <div className="u-body-center">
            <div className="u-center-name">{player.hero.name}</div>
            <div className="u-center-sub">{player.hero.title}</div>
            <div className="u-status-pills">
              {isTeammate && <span className="u-mini-tag mate">队友</span>}
              {isResponding && <span className="u-mini-tag resp">{isSelf ? '请响应' : '响应中'}</span>}
              {targetable && <span className="u-mini-tag tgt">{targetSelected ? '已选' : '点选'}</span>}
              {player.flipped && <span className="u-mini-tag flip">翻面</span>}
              {!player.alive && <span className="u-mini-tag dead">阵亡</span>}
            </div>
          </div>

          <div className="u-body-footer">
            {markEntries.length > 0 && (
              <div className="u-mark-strip">
                {markEntries.map(([key, count]) => {
                  const meta = MARK_META[key];
                  const label = meta ? meta.label : key;
                  const text = meta?.showCount === false ? label : `${label}${count}`;
                  return (
                    <span
                      key={key}
                      className="u-mark-token"
                      style={meta ? { color: meta.color } : undefined}
                      title={meta ? `${text}：${meta.desc}` : `${key} × ${count}`}
                    >
                      {text}
                    </span>
                  );
                })}
              </div>
            )}
            {player.judgeArea.length > 0 && (
              <div className="u-mini-row">
                {player.judgeArea.map((j) => (
                  <span
                    key={j.id}
                    className={`u-mini-chip judge ${j.key === 'shandian' ? 'thunder' : ''}`}
                    title={`${j.name}（${SUIT_SYMBOL[j.suit]}${formatRank(j.rank)}）`}
                  >
                    {j.name.slice(0, 1)}
                  </span>
                ))}
              </div>
            )}
            {equips.length > 0 && (
              <div className="u-mini-row">
                {equips.map((eq) => (
                  <span key={eq!.id} className="u-mini-chip equip" title={eq!.name}>
                    {eq!.name.slice(0, 2)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </button>

      <div className="u-seat-caption">
        <span className="u-seat-ord">{player.turnOrder}号位</span>
        {!isSelf && <span className="u-seat-dist">距{player.distanceFromViewer}</span>}
        {isSelf && <span className="u-seat-dist">牌{player.handCount}/{player.handLimit}</span>}
      </div>
    </div>
  );
};
