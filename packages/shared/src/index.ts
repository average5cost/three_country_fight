export * from './types.js';
export * from './protocol.js';

import type {
  CardColor,
  DraftMode,
  Faction,
  HeroEdition,
  ModeMetadata,
  Phase,
  PlayerRole,
  Rank,
  SkillCategory,
  Suit,
} from './types.js';

export const SUIT_SYMBOL: Record<Suit, string> = {
  spade: '♠',
  heart: '♥',
  club: '♣',
  diamond: '♦',
};

export const SUIT_NAME: Record<Suit, string> = {
  spade: '黑桃',
  heart: '红桃',
  club: '梅花',
  diamond: '方块',
};

export function getSuitColor(suit: Suit): CardColor {
  return suit === 'heart' || suit === 'diamond' ? 'red' : 'black';
}

export function formatRank(rank: Rank): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export const FACTION_META: Record<Faction, { name: string; color: string; bg: string }> = {
  wei: { name: '魏', color: '#4d8ce0', bg: 'rgba(77, 140, 224, 0.18)' },
  shu: { name: '蜀', color: '#d4483b', bg: 'rgba(212, 72, 59, 0.18)' },
  wu: { name: '吴', color: '#38a169', bg: 'rgba(56, 161, 105, 0.18)' },
  qun: { name: '群', color: '#c4a24d', bg: 'rgba(196, 162, 77, 0.18)' },
  god: { name: '神', color: '#b7791f', bg: 'rgba(214, 158, 46, 0.22)' },
};

export const EDITION_META: Record<HeroEdition, { short: string; label: string; color: string }> = {
  std: { short: '标', label: '标准包', color: '#8c9aa6' },
  limit: { short: '界', label: '界限突破', color: '#d99b26' },
  feng: { short: '风', label: '神话再临·风', color: '#4ea8de' },
  huo: { short: '火', label: '神话再临·火', color: '#e76f51' },
  lin: { short: '林', label: '神话再临·林', color: '#52b788' },
  shan: { short: '山', label: '神话再临·山', color: '#9c89b8' },
  yin: { short: '阴', label: '神话再临·阴', color: '#5c6bc0' },
  lei: { short: '雷', label: '神话再临·雷', color: '#ab47bc' },
  god: { short: '神', label: '神将', color: '#f4c430' },
  yj2011: { short: '一将', label: '一将成名', color: '#c97b63' },
  sp: { short: 'SP', label: 'SP 武将', color: '#26a69a' },
};

export const SKILL_CATEGORY_LABEL: Record<SkillCategory, string> = {
  normal: '常规技',
  compulsory: '锁定技',
  lord: '主公技',
  limited: '限定技',
  awakening: '觉醒技',
};

export interface MarkMeta {
  label: string;
  showCount: boolean;
  color: string;
  desc: string;
}

export const MARK_META: Record<string, MarkMeta> = {
  ju: {
    label: '橘',
    showCount: true,
    color: '#f5a642',
    desc: '陆绩【怀橘】：摸牌阶段额外摸 1 张，受伤害时移去 1 枚防止此伤害。',
  },
  tian: {
    label: '田',
    showCount: true,
    color: '#88d46c',
    desc: '邓艾【屯田】：计算与其他角色距离 -X；满 3 枚准备阶段觉醒【凿险】，之后可将「田」当【顺手牵羊】使用。',
  },
  liang: {
    label: '粮',
    showCount: true,
    color: '#ebc25c',
    desc: '李丰【屯储/输粮】：有「粮」期间不能出【杀】；任意角色结束阶段可移 1 枚令手牌不足体力者摸 2 张牌。',
  },
  qian: {
    label: '谦',
    showCount: false,
    color: '#6ec6ec',
    desc: '孔融【礼让/名士】：受伤时来源弃 1 牌（黑归孔融/红回血）；下回合准备阶段移去并跳过摸牌。',
  },
  chenglue_yin: {
    label: '成略·阴',
    showCount: false,
    color: '#9aa8ff',
    desc: '许攸【成略】转换技当前为阴：下次发动摸 2 张弃 1 张。',
  },
  juzhan_yin: {
    label: '拒战·阴',
    showCount: false,
    color: '#f08e7a',
    desc: '严颜【拒战】转换技当前为阴：出【杀】可获得目标 1 张牌。',
  },
  chanyuan: {
    label: '缠怨',
    showCount: false,
    color: '#d87cf2',
    desc: '于吉衍生锁定技【缠怨】：不能质疑【蛊惑】，且体力值 ≤ 1 时其余所有技能失效。',
  },
  zhixi: {
    label: '止息',
    showCount: false,
    color: '#f2994a',
    desc: '孙鲁育衍生锁定技【止息】：本回合出牌阶段至多使用体力值张牌，使用锦囊牌后即封锁出牌。',
  },
  zhengu: {
    label: '镇骨',
    showCount: false,
    color: '#7da7d9',
    desc: '郝昭【镇骨】：本角色下个回合结束时，手牌将摸至或弃至与郝昭相同（至多摸至 5 张）。',
  },
  abolished: {
    label: '废区',
    showCount: false,
    color: '#e06c6c',
    desc: '张绣【雄乱】：装备区与判定区已废除。',
  },
};

export const PUBLIC_ZONE_LABEL: Record<string, string> = {
  tian: '田（邓艾）',
  liang: '粮（李丰）',
};

export const PHASE_LABEL: Record<Phase, string> = {
  mulligan: '手气卡换牌',
  prepare: '准备阶段',
  judge: '判定阶段',
  draw: '摸牌阶段',
  play: '出牌阶段',
  discard: '弃牌阶段',
  end: '结束阶段',
  game_over: '对局结束',
};

export const DRAFT_MODE_META: Record<
  DraftMode,
  { id: DraftMode; name: string; candidateCount: number; rerollsPerSlot: number; desc: string }
> = {
  free_pick: {
    id: 'free_pick',
    name: '自由单选',
    candidateCount: 0,
    rerollsPerSlot: 0,
    desc: '从当前可用标将与界将池中直接任选一名武将出战',
  },
  random_5: {
    id: 'random_5',
    name: '随机 5 选 1（可换将）',
    candidateCount: 5,
    rerollsPerSlot: 1,
    desc: '随机分配 5 名不重复武将，每个候选槽位允许刷新更换 1 次',
  },
  random_7: {
    id: 'random_7',
    name: '随机 7 选 1（可换将）',
    candidateCount: 7,
    rerollsPerSlot: 1,
    desc: '随机分配 7 名不重复武将，每个候选槽位允许刷新更换 1 次',
  },
};

export const ROLE_META: Record<PlayerRole, { name: string; color: string }> = {
  duelist: { name: '决斗者', color: '#8c9aa6' },
  team_a: { name: '暖色方', color: '#d47a2a' },
  team_b: { name: '冷色方', color: '#2f7ec7' },
  lord: { name: '主公', color: '#c4362d' },
  loyalist: { name: '忠臣', color: '#c7972c' },
  rebel: { name: '反贼', color: '#2e8b57' },
  renegade: { name: '内奸', color: '#4d6cc9' },
};

export const MODE_LIST: ModeMetadata[] = [
  {
    id: 'duel_1v1',
    name: '1v1 单挑场',
    playerCount: 2,
    implemented: true,
    desc: '双人对决（支持人机对战与宿舍局域网双人联机），先击败对手者获胜',
  },
  {
    id: 'mode_2v2',
    name: '2v2 阵营场',
    playerCount: 4,
    implemented: true,
    desc: '暖色（1/4位）vs 冷色（2/3位），一号位首回合少摸 1 牌，队友阵亡存活队友补 1 牌',
  },
  {
    id: 'identity_5',
    name: '5人身份场',
    playerCount: 5,
    implemented: true,
    desc: '1主1忠2反1内，主公明置+1血，击杀反贼摸 3 牌，主公杀忠臣弃置全部手牌与装备',
  },
  {
    id: 'identity_8',
    name: '8人身份场（军八）',
    playerCount: 8,
    implemented: true,
    desc: '1主2忠4反1内经典军八，含主公+1血、环形八座距离、反贼摸 3 牌与主杀忠弃全牌',
  },
];
