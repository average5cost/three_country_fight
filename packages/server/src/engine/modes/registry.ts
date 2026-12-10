import type { GameModeId, ModeMetadata } from '@sgs/shared';
import type { GameModeStrategy } from './base.js';
import { Duel1v1Mode } from './duel1v1.js';
import { Identity5Mode, Identity8Mode } from './identity.js';
import { Mode2v2Strategy } from './mode2v2.js';

export class GameModeRegistry {
  private readonly strategies = new Map<GameModeId, GameModeStrategy>();

  constructor() {
    this.register(new Duel1v1Mode());
    this.register(new Mode2v2Strategy());
    this.register(new Identity5Mode());
    this.register(new Identity8Mode());
  }

  register(strategy: GameModeStrategy): void {
    this.strategies.set(strategy.metadata.id, strategy);
  }

  get(id: GameModeId): GameModeStrategy | undefined {
    return this.strategies.get(id);
  }

  listMetadata(): ModeMetadata[] {
    return Array.from(this.strategies.values()).map((s) => s.metadata);
  }
}
