import type {
  CardKey,
  ClientGameView,
  DraftMode,
  DraftStateView,
  EquipSlot,
  GameModeId,
  HeroDetailView,
  ModeMetadata,
  RoomStateView,
  Suit,
} from './types.js';

export type ClientAction =
  | {
      type: 'PLAY_CARD';
      cardId: string;
      targetSeat?: number;
    }
  | {
      type: 'PLAY_CONVERTED_CARD';
      skillId: string;
      asCardKey: CardKey;
      handCardIds: string[];
      equipSlots: EquipSlot[];
      targetSeat?: number;
    }
  | {
      type: 'USE_ACTIVE_SKILL';
      skillId: string;
      handCardIds: string[];
      equipSlots: EquipSlot[];
      targetSeat?: number;
    }
  | {
      type: 'END_PLAY_PHASE';
    }
  | {
      type: 'MULLIGAN_SWAP';
    }
  | {
      type: 'MULLIGAN_CONFIRM';
    }
  | {
      type: 'RESPOND';
      requestId: string;
      cancel?: boolean;
      handCardIds?: string[];
      equipSlots?: EquipSlot[];
      skillId?: string;
      targetZone?: 'hand' | EquipSlot | 'judge';
      targetHandIndex?: number;
      accepted?: boolean;
      optionId?: string;
      suit?: Suit;
      topCardIds?: string[];
      bottomCardIds?: string[];
    };

export type ClientMessage =
  | {
      type: 'CREATE_ROOM';
      playerName: string;
      modeId: GameModeId;
      draftMode: DraftMode;
      vsAI: boolean;
    }
  | {
      type: 'JOIN_ROOM';
      roomId: string;
      playerName: string;
    }
  | {
      type: 'START_DRAFT';
      fillWithAI?: boolean;
    }
  | {
      type: 'DRAFT_REROLL';
      slotIndex: number;
    }
  | {
      type: 'DRAFT_SELECT';
      heroId: string;
    }
  | {
      type: 'GAME_ACTION';
      action: ClientAction;
    }
  | {
      type: 'RESTART_ROOM';
      draftMode?: DraftMode;
    };

export type ServerMessage =
  | {
      type: 'WELCOME';
      modes: ModeMetadata[];
      heroes: HeroDetailView[];
    }
  | {
      type: 'ROOM_STATE';
      room: RoomStateView;
    }
  | {
      type: 'DRAFT_STATE';
      draft: DraftStateView;
    }
  | {
      type: 'GAME_STATE';
      game: ClientGameView;
    }
  | {
      type: 'ERROR';
      message: string;
    };
