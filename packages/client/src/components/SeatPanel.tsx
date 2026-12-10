import React from 'react';
import {
  EDITION_META,
  FACTION_META,
  formatRank,
  ROLE_META,
  SUIT_SYMBOL,
  type DamageFeedbackView,
  type EquipSlot,
  type PlayerView,
} from '@sgs/shared';
import { HpBar } from './HpBar.js';

interface SeatPanelProps {
  player: PlayerView;
  isSelf?: boolean;
  isTeammate?: boolean;
  isResponding?: boolean;
  compact?: boolean;
  targetable?: boolean;
  targetSelected?: boolean;
  selectableEquipSlots?: EquipSlot[];
  selectedEquipSlots?: EquipSlot[];
  damageHit?: DamageFeedbackView | null;
  onSelectTarget?: () => void;
  onToggleEquip?: (slot: EquipSlot) => void;
  onInspectHero?: () => void;
}

const EQUIP_LABELS: Array<{ slot: EquipSlot; label: string }> = [
  { slot: 'weapon', label: '武器' },
  { slot: 'armor', label: '防具' },
  { slot: 'horsePlus', label: '+1马' },
  { slot: 'horseMinus', label: '-1马' },
];

export const SeatPanel: React.FC<SeatPanelProps> = ({
  player,
  isSelf = false,
  isTeammate = false,
  isResponding = false,
  compact = false,
  targetable = false,
  targetSelected = false,
  selectableEquipSlots = [],
  selectedEquipSlots = [],
  damageHit = null,
  onSelectTarget,
  onToggleEquip,
  onInspectHero,
}) => {
  const faction = FACTION_META[player.effectiveFaction];
  const edition = EDITION_META[player.hero.edition];
  const cls = [
    'seat-panel',
    player.isCurrentTurn ? 'current-turn' : '',
    isResponding ? 'responding' : '',
    compact ? 'compact-seat' : '',
    targetable ? 'targetable' : '',
    targetSelected ? 'target-selected' : '',
    !player.alive ? 'dead' : '',
    damageHit ? 'damage-hit' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={cls}
      data-seat-index={player.seatIndex}
      onClick={targetable ? onSelectTarget : undefined}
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
      <div className="seat-header">
        <div className="row-wrap" style={{ gap: 6 }}>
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
              style={{
                background: player.roleVisible ? ROLE_META[player.role].color : '#3c4846',
                color: '#fff',
              }}
            >
              {player.roleVisible ? ROLE_META[player.role].name : '暗置'}
            </span>
          )}
          {isTeammate && (
            <span className="badge" style={{ background: '#215442', color: '#9ff0ce' }}>
              队友
            </span>
          )}
          <span className="seat-hero-name">{player.hero.name}</span>
          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
            {player.isAI ? 'AI' : isSelf ? '你' : (player.nickname ?? '')}
          </span>
          {onInspectHero && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={(e) => {
                e.stopPropagation();
                onInspectHero();
              }}
            >
              详情
            </button>
          )}
        </div>
        <div className="row-wrap" style={{ gap: 10 }}>
          {!isSelf && (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              距离 {player.distanceFromViewer}
            </span>
          )}
          <span style={{ fontSize: 12, color: 'var(--gold-bright)' }}>
            手牌 {player.handCount}
          </span>
          <HpBar hp={player.hp} maxHp={player.maxHp} />
        </div>
      </div>

      <div className="equip-row">
        {EQUIP_LABELS.map(({ slot, label }) => {
          const card = player.equip[slot];
          if (compact && !card) return null;
          const canSelect = selectableEquipSlots.includes(slot);
          const isSelected = selectedEquipSlots.includes(slot);
          const chipCls = [
            'equip-chip',
            card ? 'filled' : '',
            canSelect ? 'selectable' : '',
            isSelected ? 'selected' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <span
              key={slot}
              className={chipCls}
              title={card ? `${card.name}：${card.desc}` : `空${label}栏`}
              onClick={(e) => {
                if (canSelect && onToggleEquip) {
                  e.stopPropagation();
                  onToggleEquip(slot);
                }
              }}
            >
              {label}：
              {card
                ? `${SUIT_SYMBOL[card.suit]}${formatRank(card.rank)} ${card.name}`
                : '无'}
            </span>
          );
        })}
      </div>

      {(!compact || player.judgeArea.length > 0) && (
        <div className="judge-row">
          <span className="judge-label">判定区：</span>
          {player.judgeArea.length === 0 ? (
            <span className="equip-chip">无</span>
          ) : (
            player.judgeArea.map((card) => (
              <span
                key={card.id}
                className={`judge-chip ${card.key === 'shandian' ? 'thunder' : ''}`}
                title={`${card.name}：${card.desc}`}
              >
                {SUIT_SYMBOL[card.suit]}
                {formatRank(card.rank)} {card.name}
              </span>
            ))
          )}
        </div>
      )}

      <div className="skill-tags">
        {player.activeSkills.map((sk) => (
          <span key={sk.id} className="skill-pill" title={sk.desc}>
            【{sk.name}】
          </span>
        ))}
        {isResponding && (
          <span className="badge responding-badge">响应中</span>
        )}
        {player.flipped && (
          <span className="badge" style={{ background: '#5b3c7a', color: '#ebd8ff' }}>
            已翻面
          </span>
        )}
        {player.isCurrentTurn && (
          <span className="badge" style={{ background: 'rgba(201,164,92,0.22)', color: 'var(--gold-bright)' }}>
            当前回合
          </span>
        )}
        {targetable && (
          <span className="badge" style={{ background: '#a6322b', color: '#fff' }}>
            {targetSelected ? '已选目标' : '点击指定'}
          </span>
        )}
        {!player.alive && (
          <span className="badge" style={{ background: '#5b2321', color: '#ffd9d6' }}>
            已阵亡
          </span>
        )}
      </div>
    </div>
  );
};
