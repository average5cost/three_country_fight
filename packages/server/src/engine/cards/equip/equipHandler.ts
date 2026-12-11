import type { CardKey } from '@sgs/shared';
import type { CardHandler } from '../types.js';

function createEquipHandler(key: CardKey): CardHandler {
  return {
    key,
    needsTarget: false,
    canUse(_engine, actor) {
      return !actor.abolishedEquip;
    },
    getValidTargets() {
      return [];
    },
    resolve(engine, actor, cardUse, _targetSeat, done) {
      const card = cardUse.sourceCards[0];
      if (!card || !card.slot) {
        done();
        return;
      }
      engine.equipCard(actor.seatIndex, card);
      done();
    },
  };
}

export const EQUIP_CARD_HANDLERS: CardHandler[] = [
  createEquipHandler('zhuge_crossbow'),
  createEquipHandler('qinggang_sword'),
  createEquipHandler('renwang_shield'),
  createEquipHandler('bagua_array'),
];
