import type { CardKey } from '@sgs/shared';
import type { CardHandler } from './types.js';
import { BASIC_CARD_HANDLERS } from './basic/basicHandlers.js';
import { EQUIP_CARD_HANDLERS } from './equip/equipHandler.js';
import { DELAY_TRICK_HANDLERS } from './trick/delayTrickHandlers.js';
import { TRICK_CARD_HANDLERS } from './trick/trickHandlers.js';

export class CardHandlerRegistry {
  private readonly handlers = new Map<CardKey, CardHandler>();

  constructor(
    initialHandlers: CardHandler[] = [
      ...BASIC_CARD_HANDLERS,
      ...EQUIP_CARD_HANDLERS,
      ...TRICK_CARD_HANDLERS,
      ...DELAY_TRICK_HANDLERS,
    ],
  ) {
    for (const h of initialHandlers) {
      this.register(h);
    }
  }

  register(handler: CardHandler): void {
    this.handlers.set(handler.key, handler);
  }

  get(key: CardKey): CardHandler | undefined {
    return this.handlers.get(key);
  }
}
