import type {
  Card,
  CardColor,
  CardKey,
  CardUse,
  DamageNature,
  EquipAreaView,
  EquipSlot,
  Faction,
  Gender,
  HeroProfile,
  PendingRequestType,
  PlayerRole,
  Rank,
  Suit,
  TargetZoneCardOption,
  UsableConvertSkillView,
} from '@sgs/shared';

export interface RuntimeSkill {
  id: string;
  source: 'innate' | 'acquired' | 'huashen';
  disabledUntilEndOfTurn: boolean;
}

export interface TurnFlags {
  strikesUsed: number;
  extraStrikeLimit: number;
  extraHandLimit: number;
  jiuBonus: number;
  usedSkills: Record<string, boolean>;
  usedOrPlayedStrike: boolean;
  luoyiBonus: boolean;
  zhaxiangActive: boolean;
  yijueNoPlay: boolean;
  yijueHeartBonusSeat?: number;
  rendeGivenCount: number;
  rendeTargetsUsed: number[];
  fangquanSkippedPlay: boolean;
  skipDrawPhase: boolean;
  skipPlayPhase: boolean;
  skipDiscardPhase: boolean;
}

export interface PlayerState {
  seatIndex: number;
  name: string;
  nickname: string;
  isAI: boolean;
  connected: boolean;
  role: PlayerRole;
  roleVisibleToAll: boolean;
  team: string;
  hero: HeroProfile;
  // 动态覆写属性（预留给左慈【化身】等会改变势力/性别的机制）
  factionOverride?: Faction;
  genderOverride?: Gender;
  hp: number;
  maxHp: number;
  lastTurnEndHp: number;
  alive: boolean;
  flipped: boolean;
  hand: Card[];
  equip: EquipAreaView;
  judgeArea: Card[];
  activeSkills: RuntimeSkill[];
  usedLimitedSkills: Set<string>;
  marks: Record<string, number>;
  // 私人扩展区（预留给左慈化身牌、邓艾田、神诸葛星、界陆逊谦逊）
  zones: Record<string, Card[]>;
  turnFlags: TurnFlags;
}

export interface JudgeResult {
  card: Card;
  suit: Suit;
  color: CardColor;
  rank: Rank;
}

export interface PindianResult {
  initiatorSeat: number;
  targetSeat: number;
  initiatorCard: Card;
  targetCard: Card;
  initiatorWon: boolean;
}

export interface DamageEvent {
  targetSeat: number;
  sourceSeat: number | null;
  amount: number;
  nature: DamageNature;
  sourceCards: Card[];
  viaCardKey?: CardKey;
}

export interface PendingResponsePayload {
  cancel?: boolean;
  handCardIds?: string[];
  equipSlots?: EquipSlot[];
  skillId?: string;
  targetZone?: 'hand' | EquipSlot | 'judge';
  targetHandIndex?: number;
  accepted?: boolean;
  optionId?: string;
  suit?: Suit;
}

export interface InternalPendingRequest {
  id: string;
  type: PendingRequestType;
  targetSeat: number;
  prompt: string;
  canCancel: boolean;
  minCount?: number;
  maxCount?: number;
  validHandCardIds?: string[];
  validEquipSlots?: EquipSlot[];
  convertSkills?: UsableConvertSkillView[];
  targetSeatOfChoice?: number;
  targetCardOptions?: TargetZoneCardOption[];
  skillId?: string;
  skillName?: string;
  options?: Array<{ id: string; label: string; desc?: string }>;
  suits?: Suit[];
  judgeCard?: Card;
  judgeReason?: string;
  waitDurationMs?: number;
  highlightSeat?: number;
  dyingSeat?: number;
  wuxieMeta?: {
    trickKey: CardKey;
    trickTargetSeat: number;
    currentlyNullified: boolean;
  };
  resolve: (payload: PendingResponsePayload) => void;
}

export function createEmptyTurnFlags(): TurnFlags {
  return {
    strikesUsed: 0,
    extraStrikeLimit: 0,
    extraHandLimit: 0,
    jiuBonus: 0,
    usedSkills: {},
    usedOrPlayedStrike: false,
    luoyiBonus: false,
    zhaxiangActive: false,
    yijueNoPlay: false,
    rendeGivenCount: 0,
    rendeTargetsUsed: [],
    fangquanSkippedPlay: false,
    skipDrawPhase: false,
    skipPlayPhase: false,
    skipDiscardPhase: false,
  };
}
