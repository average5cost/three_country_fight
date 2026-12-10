import type { CardKey, CardUse } from '@sgs/shared';
import type { PlayerState } from '../core/types.js';
import type { GameEngine } from '../core/gameEngine.js';

export interface CardHandler {
  readonly key: CardKey;
  readonly needsTarget: boolean;
  canUse(engine: GameEngine, actor: PlayerState, cardUse?: CardUse): boolean;
  getValidTargets(engine: GameEngine, actor: PlayerState, cardUse?: CardUse): number[];
  resolve(
    engine: GameEngine,
    actor: PlayerState,
    cardUse: CardUse,
    targetSeat: number | undefined,
    done: () => void,
  ): void;
}
