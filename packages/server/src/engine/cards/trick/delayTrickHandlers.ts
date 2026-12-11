import type { CardHandler } from '../types.js';

export const DELAY_TRICK_HANDLERS: CardHandler[] = [
  // ======================== 【乐不思蜀】 ========================
  {
    key: 'lebusishu',
    needsTarget: true,
    canUse(engine, actor) {
      return this.getValidTargets(engine, actor).length > 0;
    },
    getValidTargets(engine, actor, cardUse) {
      return engine.getOtherAliveSeats(actor.seatIndex).filter((seat) => {
        if (actor.turnFlags.blockedTargetSeats.includes(seat)) return false;
        const target = engine.getPlayer(seat);
        if (!engine.canTargetWithCard(target, 'lebusishu', cardUse)) return false;
        return !target.judgeArea.some((c) => c.key === 'lebusishu');
      });
    },
    resolve(engine, actor, cardUse, targetSeat, done) {
      const seat = targetSeat ?? this.getValidTargets(engine, actor)[0];
      const card = cardUse.sourceCards[0];
      if (seat !== undefined && card) {
        engine.placeJudgeCard(seat, card);
      }
      done();
    },
  },

  // ======================== 【兵粮寸断】 ========================
  {
    key: 'bingliang',
    needsTarget: true,
    canUse(engine, actor) {
      return this.getValidTargets(engine, actor).length > 0;
    },
    getValidTargets(engine, actor, cardUse) {
      return engine.getOtherAliveSeats(actor.seatIndex).filter((seat) => {
        if (actor.turnFlags.blockedTargetSeats.includes(seat)) return false;
        const target = engine.getPlayer(seat);
        if (!engine.canTargetWithCard(target, 'bingliang', cardUse)) return false;
        const ignoreDist = engine.ignoresTrickDistance(actor, cardUse, seat);
        if (!ignoreDist && engine.getDistance(actor.seatIndex, seat) > 1) return false;
        return !target.judgeArea.some((c) => c.key === 'bingliang');
      });
    },
    resolve(engine, actor, cardUse, targetSeat, done) {
      const seat = targetSeat ?? this.getValidTargets(engine, actor)[0];
      const card = cardUse.sourceCards[0];
      if (seat !== undefined && card) {
        engine.placeJudgeCard(seat, card);
      }
      done();
    },
  },

  // ======================== 【闪电】 ========================
  {
    key: 'shandian',
    needsTarget: false,
    canUse(_engine, actor) {
      return !actor.abolishedJudge && !actor.judgeArea.some((c) => c.key === 'shandian');
    },
    getValidTargets() {
      return [];
    },
    resolve(engine, actor, cardUse, _targetSeat, done) {
      const card = cardUse.sourceCards[0];
      if (card) {
        engine.placeJudgeCard(actor.seatIndex, card);
      }
      done();
    },
  },
];
