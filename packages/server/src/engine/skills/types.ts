import type {
  Card,
  CardKey,
  CardUse,
  EquipSlot,
  SkillMeta,
  UsableActiveSkillView,
} from '@sgs/shared';
import type { DamageEvent, JudgeResult, PlayerState } from '../core/types.js';
import type { GameEngine } from '../core/gameEngine.js';

export type ConversionContext = 'play' | 'ask_strike' | 'ask_dodge' | 'ask_peach' | 'ask_wuxie';

export interface SkillConversionSpec {
  asCardKey: CardKey;
  contexts: ConversionContext[];
  allowEquip?: boolean;
  canUseInContext?: (engine: GameEngine, player: PlayerState, context: ConversionContext) => boolean;
  cardFilter: (engine: GameEngine, player: PlayerState, card: Card) => boolean;
  hint: string;
}

export interface ActiveSkillPayload {
  handCardIds: string[];
  equipSlots: EquipSlot[];
  targetSeat?: number;
}

export interface SkillDefinition {
  meta: SkillMeta;
  modifiers?: {
    unlimitedStrike?: (engine: GameEngine, player: PlayerState) => boolean;
    handLimit?: (engine: GameEngine, player: PlayerState, currentLimit: number) => number;
    distanceFrom?: (engine: GameEngine, from: PlayerState, to: PlayerState) => number;
    ignoreTrickDistance?: (engine: GameEngine, player: PlayerState) => boolean;
    ignoreStrikeDistance?: (engine: GameEngine, player: PlayerState, cardUse: CardUse) => boolean;
    canBeTargetedByCard?: (engine: GameEngine, target: PlayerState, cardKey: CardKey) => boolean;
    requiredDodgesForStrike?: (engine: GameEngine, attacker: PlayerState, target: PlayerState) => number;
    requiredStrikesForDuel?: (engine: GameEngine, source: PlayerState, responder: PlayerState) => number;
  };
  conversions?: SkillConversionSpec[];
  active?: {
    getUsage: (engine: GameEngine, player: PlayerState) => UsableActiveSkillView | null;
    execute: (
      engine: GameEngine,
      player: PlayerState,
      payload: ActiveSkillPayload,
      done: () => void,
    ) => void;
  };
  hooks?: {
    onPreparePhase?: (engine: GameEngine, player: PlayerState, next: () => void) => void;
    onDrawPhase?: (
      engine: GameEngine,
      player: PlayerState,
      drawCtx: { count: number },
      next: () => void,
    ) => void;
    onBeforeDiscardPhase?: (engine: GameEngine, player: PlayerState, next: () => void) => void;
    onEndPhase?: (engine: GameEngine, player: PlayerState, next: () => void) => void;
    onCardUsed?: (engine: GameEngine, player: PlayerState, cardUse: CardUse, next: () => void) => void;
    canTriggerStrikeTargeted?: (
      engine: GameEngine,
      attacker: PlayerState,
      target: PlayerState,
      strikeCtx: { unblockable: boolean; cardUse?: CardUse },
    ) => boolean;
    onStrikeTargeted?: (
      engine: GameEngine,
      attacker: PlayerState,
      target: PlayerState,
      strikeCtx: { unblockable: boolean; cardUse?: CardUse },
      next: () => void,
    ) => void;
    onAfterDamage?: (engine: GameEngine, target: PlayerState, event: DamageEvent, next: () => void) => void;
    onDamageDealt?: (engine: GameEngine, source: PlayerState, event: DamageEvent, next: () => void) => void;
    onGlobalDamageDealt?: (engine: GameEngine, owner: PlayerState, event: DamageEvent, next: () => void) => void;
    onAfterLoseHp?: (engine: GameEngine, player: PlayerState, amount: number, next: () => void) => void;
    onAfterDodgePlayed?: (engine: GameEngine, player: PlayerState, next: () => void) => void;
    onBecomingStrikeTarget?: (
      engine: GameEngine,
      attacker: PlayerState,
      target: PlayerState,
      strikeCtx: { unblockable: boolean; cancelled?: boolean; cardUse?: CardUse },
      next: () => void,
    ) => void;
    onBecomingDuelTarget?: (
      engine: GameEngine,
      actor: PlayerState,
      target: PlayerState,
      next: () => void,
    ) => void;
    onOtherPlayerDeath?: (
      engine: GameEngine,
      owner: PlayerState,
      victim: PlayerState,
      deathCards: Card[],
      onClaimedAll: () => void,
      onSkip: () => void,
    ) => void;
    onHandEmpty?: (engine: GameEngine, player: PlayerState) => void;
    onEquipLost?: (engine: GameEngine, player: PlayerState, card: Card) => void;
    onAfterJudge?: (engine: GameEngine, player: PlayerState, result: JudgeResult, next: () => void) => void;
    onGlobalJudgeResolved?: (
      engine: GameEngine,
      owner: PlayerState,
      judgedPlayer: PlayerState,
      result: JudgeResult,
      next: () => void,
    ) => void;
    onModifyJudge?: (
      engine: GameEngine,
      owner: PlayerState,
      judgedSeat: number,
      judgeCard: Card,
      onReplace: (handCardId: string) => void,
      onSkip: () => void,
    ) => void;
  };
}
