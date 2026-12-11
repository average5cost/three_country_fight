export type Suit = 'spade' | 'heart' | 'club' | 'diamond';
export type EffectiveSuit = Suit | 'none';
export type CardColor = 'red' | 'black';
export type EffectiveColor = CardColor | 'none';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type DamageNature = 'normal' | 'fire' | 'thunder';

export type CardType = 'basic' | 'trick' | 'equip';
export type CardSubType =
  | 'basic'
  | 'trick_normal'
  | 'trick_delay'
  | 'equip_weapon'
  | 'equip_armor'
  | 'equip_horse_plus'
  | 'equip_horse_minus';

export type EquipSlot = 'weapon' | 'armor' | 'horsePlus' | 'horseMinus';

export type CardKey =
  | 'strike'
  | 'dodge'
  | 'peach'
  | 'wuzhong'
  | 'guohe'
  | 'shunshou'
  | 'duel'
  | 'nanman'
  | 'wuxie'
  | 'lebusishu'
  | 'bingliang'
  | 'shandian'
  | 'zhuge_crossbow'
  | 'qinggang_sword'
  | 'renwang_shield'
  | 'bagua_array';

export interface Card {
  id: string;
  key: CardKey;
  name: string;
  type: CardType;
  subType: CardSubType;
  slot?: EquipSlot;
  attackRange?: number;
  suit: Suit;
  rank: Rank;
  color: CardColor;
  nature?: DamageNature;
  shortDesc: string;
  desc: string;
}

export interface CardUse {
  asCardKey: CardKey;
  asCardName: string;
  sourceCards: Card[];
  effectiveSuit: EffectiveSuit;
  effectiveColor: EffectiveColor;
  nature: DamageNature;
  skillId?: string;
  skillName?: string;
}

export type Faction = 'wei' | 'shu' | 'wu' | 'qun' | 'god';
export type Gender = 'male' | 'female';
export type HeroEdition =
  | 'std'
  | 'limit'
  | 'feng'
  | 'huo'
  | 'lin'
  | 'shan'
  | 'yin'
  | 'lei'
  | 'god'
  | 'yj2011'
  | 'sp';

export type SkillCategory = 'normal' | 'compulsory' | 'lord' | 'limited' | 'awakening';

export interface SkillMeta {
  id: string;
  name: string;
  category: SkillCategory;
  desc: string;
}

export interface HeroProfile {
  id: string;
  code: string;
  name: string;
  title: string;
  faction: Faction;
  gender: Gender;
  edition: HeroEdition;
  pack: string;
  maxHp: number;
  initialHp?: number;
  skillIds: string[];
  implemented: boolean;
}

export interface HeroDetailView extends HeroProfile {
  skills: SkillMeta[];
}

export type GameModeId = 'duel_1v1' | 'mode_2v2' | 'identity_5' | 'identity_8';
export type DraftMode = 'free_pick' | 'random_5' | 'random_7';
export type PlayerRole =
  | 'duelist'
  | 'lord'
  | 'loyalist'
  | 'rebel'
  | 'renegade'
  | 'team_a'
  | 'team_b';

export type Phase =
  | 'mulligan'
  | 'prepare'
  | 'judge'
  | 'draw'
  | 'play'
  | 'discard'
  | 'end'
  | 'game_over';

export interface EquipAreaView {
  weapon: Card | null;
  armor: Card | null;
  horsePlus: Card | null;
  horseMinus: Card | null;
}

export interface RuntimeSkillView {
  id: string;
  name: string;
  category: SkillCategory;
  desc: string;
  source: 'innate' | 'acquired' | 'huashen';
  disabled: boolean;
}

export interface PlayerView {
  seatIndex: number;
  turnOrder: number;
  name: string;
  nickname?: string;
  isAI: boolean;
  connected: boolean;
  role: PlayerRole;
  roleVisible: boolean;
  team: string;
  hero: HeroDetailView;
  effectiveFaction: Faction;
  effectiveGender: Gender;
  hp: number;
  maxHp: number;
  alive: boolean;
  flipped: boolean;
  hand: Card[];
  handCount: number;
  equip: EquipAreaView;
  judgeArea: Card[];
  activeSkills: RuntimeSkillView[];
  marks: Record<string, number>;
  publicZones: Record<string, Card[]>;
  strikesUsed: number;
  strikeLimit: number;
  handLimit: number;
  isCurrentTurn: boolean;
  distanceFromViewer: number;
}

export interface TableCardView {
  seq: number;
  actorSeat: number;
  actorName: string;
  asCardKey: CardKey;
  asCardName: string;
  sourceCards: Card[];
  skillName?: string;
  note?: string;
}

export interface UsableConvertSkillView {
  skillId: string;
  skillName: string;
  asCardKey: CardKey;
  asCardName: string;
  validHandCardIds: string[];
  validEquipSlots: EquipSlot[];
  needsTarget?: boolean;
  validTargetSeats?: number[];
  hint: string;
}

export interface UsableActiveSkillView {
  skillId: string;
  skillName: string;
  minCards: number;
  maxCards: number;
  allowEquip: boolean;
  validHandCardIds: string[];
  validEquipSlots: EquipSlot[];
  needsTarget: boolean;
  validTargetSeats: number[];
  hint: string;
}

export interface LegalPlayView {
  playableHandCardIds: string[];
  cardValidTargets: Record<string, number[]>;
  usableActiveSkills: UsableActiveSkillView[];
  usableConvertSkills: UsableConvertSkillView[];
  canEndPlayPhase: boolean;
}

export type PendingRequestType =
  | 'ask_dodge'
  | 'ask_strike'
  | 'ask_peach'
  | 'ask_wuxie'
  | 'blind_wait'
  | 'discard_cards'
  | 'choose_target_card'
  | 'confirm_skill'
  | 'choose_suit'
  | 'choose_option'
  | 'pindian_choose'
  | 'modify_judge'
  | 'arrange_deck';

export interface ArrangeDeckMeta {
  aliveCount: number;
  phase: 'prepare' | 'end';
  judgeHints: string[];
  canRepeatOnAllBottom?: boolean;
}

export interface TargetZoneCardOption {
  zone: 'hand' | EquipSlot | 'judge';
  index?: number;
  card?: Card;
  label: string;
}

export interface PendingRequestView {
  id: string;
  type: PendingRequestType;
  targetSeat: number;
  isForViewer: boolean;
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
  arrangeCards?: Card[];
  arrangeMeta?: ArrangeDeckMeta;
  waitDurationMs?: number;
  respondingSeat?: number;
}

export interface GameLogEntry {
  id: number;
  turn: number;
  level: 'info' | 'action' | 'damage' | 'heal' | 'skill' | 'judge' | 'system';
  text: string;
}

export interface DamageFeedbackView {
  seq: number;
  targetSeat: number;
  amount: number;
  nature: DamageNature;
  isHpLoss: boolean;
}

export interface ActionArrowView {
  seq: number;
  fromSeat: number;
  toSeats: number[];
  label: string;
  kind: 'attack' | 'trick' | 'skill';
}

export interface MulliganView {
  remainingSwaps: number;
  confirmed: boolean;
  waitingSeatsCount: number;
}

export interface ClientGameView {
  roomId: string;
  modeId: GameModeId;
  viewerSeat: number;
  turnNumber: number;
  currentSeat: number;
  phase: Phase;
  mulligan: MulliganView | null;
  winnerSeats: number[];
  winnerText: string | null;
  deckCount: number;
  discardCount: number;
  topDiscard: Card | null;
  tableCards: TableCardView[];
  activeArrow: ActionArrowView | null;
  lastDamage: DamageFeedbackView | null;
  players: PlayerView[];
  legalPlay: LegalPlayView | null;
  pending: PendingRequestView | null;
  logs: GameLogEntry[];
}

export interface DraftSlotView {
  slotIndex: number;
  hero: HeroDetailView;
  rerollsLeft: number;
  canReroll: boolean;
}

export interface DraftSeatStatus {
  seatIndex: number;
  turnOrder: number;
  name: string;
  isAI: boolean;
  role: PlayerRole;
  roleVisible: boolean;
  confirmed: boolean;
  chosenHeroName?: string;
}

export interface DraftStateView {
  roomId: string;
  modeId: GameModeId;
  draftMode: DraftMode;
  viewerSeat: number;
  viewerRole: PlayerRole;
  viewerTurnOrder: number;
  totalSeats: number;
  slots: DraftSlotView[];
  allHeroes: HeroDetailView[];
  selectedHeroId: string | null;
  confirmed: boolean;
  remainingPoolCount: number;
  seats: DraftSeatStatus[];
}

export interface RoomSeatInfo {
  seatIndex: number;
  name: string;
  isAI: boolean;
  connected: boolean;
}

export interface RoomStateView {
  roomId: string;
  modeId: GameModeId;
  draftMode: DraftMode;
  status: 'waiting' | 'drafting' | 'playing' | 'finished';
  maxPlayers: number;
  seats: RoomSeatInfo[];
  viewerSeat: number;
  hostSeat: number;
}

export interface ModeMetadata {
  id: GameModeId;
  name: string;
  playerCount: number;
  implemented: boolean;
  desc: string;
}
