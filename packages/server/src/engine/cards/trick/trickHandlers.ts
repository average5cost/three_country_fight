import type { CardHandler } from '../types.js';
import type { GameEngine } from '../../core/gameEngine.js';
import type { PlayerState } from '../../core/types.js';

function askStrikesForResponse(
  engine: GameEngine,
  responder: PlayerState,
  requiredCount: number,
  reasonLabel: string,
  onSuccess: () => void,
  onFail: () => void,
): void {
  if (requiredCount <= 0) {
    onSuccess();
    return;
  }

  const locked = responder.turnFlags.lockedByXiongluan;
  const validHand = locked ? [] : responder.hand.filter((c) => c.key === 'strike').map((c) => c.id);
  const conversions = locked ? [] : engine.getUsableConversions(responder, 'ask_strike');
  if (validHand.length === 0 && conversions.length === 0) {
    engine.requestBlindWait(
      `等待 ${responder.name} 响应【杀】...`,
      () => {
        engine.addLog('info', `${responder.name}未打出【杀】。`);
        onFail();
      },
      1200,
      responder.seatIndex,
    );
    return;
  }

  const seqHint = requiredCount > 1 ? `（还需打出 ${requiredCount} 张【杀】）` : '';
  engine.setPending({
    type: 'ask_strike',
    targetSeat: responder.seatIndex,
    prompt: `${reasonLabel}：请打出一张【杀】${seqHint}，或放弃承受 1 点伤害`,
    canCancel: true,
    minCount: 1,
    maxCount: 1,
    validHandCardIds: validHand,
    convertSkills: conversions,
    resolve: (payload) => {
      if (payload.cancel) {
        onFail();
        return;
      }
      const played = engine.consumeResponseCard(responder, payload, 'strike');
      if (!played) {
        onFail();
        return;
      }
      if (engine.currentSeat === responder.seatIndex) {
        responder.turnFlags.usedOrPlayedStrike = true;
      }
      engine.recordTableCard(responder.seatIndex, played, `响应${reasonLabel}`);
      engine.deck.discard(played.sourceCards);
      engine.addLog(
        'action',
        `${responder.name}${played.skillName ? `发动【${played.skillName}】` : ''}打出了【杀】。`,
      );
      askStrikesForResponse(engine, responder, requiredCount - 1, reasonLabel, onSuccess, onFail);
    },
  });
}

export const TRICK_CARD_HANDLERS: CardHandler[] = [
  // ======================== 【无中生有】 ========================
  {
    key: 'wuzhong',
    needsTarget: false,
    canUse() {
      return true;
    },
    getValidTargets() {
      return [];
    },
    resolve(engine, actor, _cardUse, _targetSeat, done) {
      engine.askWuxie('wuzhong', '无中生有', actor.seatIndex, (nullified) => {
        if (nullified) {
          engine.addLog('info', `【无中生有】被【无懈可击】抵消，未能生效。`);
          done();
          return;
        }
        const drawn = engine.drawCards(actor.seatIndex, 2);
        engine.addLog('action', `${actor.name}使用【无中生有】，摸了 ${drawn.length} 张牌。`);
        done();
      });
    },
  },

  // ======================== 【过河拆桥】 ========================
  {
    key: 'guohe',
    needsTarget: true,
    canUse(engine, actor) {
      return this.getValidTargets(engine, actor).length > 0;
    },
    getValidTargets(engine, actor, cardUse) {
      return engine.getOtherAliveSeats(actor.seatIndex).filter((seat) => {
        if (actor.turnFlags.blockedTargetSeats.includes(seat)) return false;
        const target = engine.getPlayer(seat);
        return (
          engine.canTargetWithCard(target, 'guohe', cardUse) &&
          engine.getTargetZoneOptions(seat, true).length > 0
        );
      });
    },
    resolve(engine, actor, _cardUse, targetSeat, done) {
      const seat = targetSeat ?? this.getValidTargets(engine, actor)[0];
      if (seat === undefined) {
        done();
        return;
      }
      const target = engine.getPlayer(seat);
      engine.askWuxie('guohe', '过河拆桥', seat, (nullified) => {
        if (nullified || engine.getTargetZoneOptions(seat, true).length === 0) {
          if (nullified) engine.addLog('info', `【过河拆桥】被【无懈可击】抵消。`);
          done();
          return;
        }
        engine.requestChooseTargetCard(
          actor.seatIndex,
          seat,
          `【过河拆桥】：请选择弃置 ${target.name} 的一张牌`,
          (picked) => {
            if (picked) {
              engine.deck.discard([picked]);
              engine.addLog('action', `${actor.name}使用【过河拆桥】，弃置了${target.name}的【${picked.name}】。`);
            }
            done();
          },
          true,
        );
      });
    },
  },

  // ======================== 【顺手牵羊】 ========================
  {
    key: 'shunshou',
    needsTarget: true,
    canUse(engine, actor) {
      return this.getValidTargets(engine, actor).length > 0;
    },
    getValidTargets(engine, actor, cardUse) {
      return engine.getOtherAliveSeats(actor.seatIndex).filter((seat) => {
        if (actor.turnFlags.blockedTargetSeats.includes(seat)) return false;
        const target = engine.getPlayer(seat);
        if (!engine.canTargetWithCard(target, 'shunshou', cardUse)) return false;
        const ignoreDist = engine.ignoresTrickDistance(actor, cardUse, seat);
        if (!ignoreDist && engine.getDistance(actor.seatIndex, seat) > 1) return false;
        return engine.getTargetZoneOptions(seat, true).length > 0;
      });
    },
    resolve(engine, actor, _cardUse, targetSeat, done) {
      const seat = targetSeat ?? this.getValidTargets(engine, actor)[0];
      if (seat === undefined) {
        done();
        return;
      }
      const target = engine.getPlayer(seat);
      engine.askWuxie('shunshou', '顺手牵羊', seat, (nullified) => {
        if (nullified || engine.getTargetZoneOptions(seat, true).length === 0) {
          if (nullified) engine.addLog('info', `【顺手牵羊】被【无懈可击】抵消。`);
          done();
          return;
        }
        engine.requestChooseTargetCard(
          actor.seatIndex,
          seat,
          `【顺手牵羊】：请选择获得 ${target.name} 的一张牌`,
          (picked) => {
            if (picked) {
              actor.hand.push(picked);
              engine.addLog('action', `${actor.name}使用【顺手牵羊】，获得了${target.name}的一张牌。`);
            }
            done();
          },
          true,
        );
      });
    },
  },

  // ======================== 【决斗】 ========================
  {
    key: 'duel',
    needsTarget: true,
    canUse(engine, actor) {
      return this.getValidTargets(engine, actor).length > 0;
    },
    getValidTargets(engine, actor, cardUse) {
      return engine.getOtherAliveSeats(actor.seatIndex).filter(
        (seat) =>
          !actor.turnFlags.blockedTargetSeats.includes(seat) &&
          engine.canTargetWithCard(engine.getPlayer(seat), 'duel', cardUse),
      );
    },
    resolve(engine, actor, cardUse, targetSeat, done) {
      const seat = targetSeat ?? this.getValidTargets(engine, actor)[0];
      if (seat === undefined) {
        done();
        return;
      }
      const target = engine.getPlayer(seat);
      if (!target.alive) {
        done();
        return;
      }

      const loopDuel = (responder: PlayerState, opponent: PlayerState) => {
        const required = engine.getRequiredStrikesForDuel(opponent, responder);
        if (required > 1) {
          engine.addLog('skill', `${opponent.name}触发【无双】，${responder.name}决斗每次须打出 ${required} 张【杀】！`);
        }
        askStrikesForResponse(
          engine,
          responder,
          required,
          '决斗',
          () => loopDuel(opponent, responder),
          () => {
            const bonus = opponent.turnFlags.luoyiBonus ? 1 : 0;
            const amount = 1 + bonus;
            engine.addLog('damage', `${responder.name}未能打出【杀】，在【决斗】中受到${opponent.name}造成的 ${amount} 点伤害！`);
            engine.applyDamage(
              responder.seatIndex,
              opponent.seatIndex,
              amount,
              cardUse.sourceCards,
              'normal',
              'duel',
              done,
            );
          },
        );
      };

      engine.runBecomingDuelTargetHooks(actor, target, () => {
        engine.askWuxie('duel', '决斗', seat, (nullified) => {
          if (nullified) {
            engine.addLog('info', `【决斗】被【无懈可击】抵消。`);
            done();
            return;
          }
          loopDuel(target, actor);
        });
      });
    },
  },

  // ======================== 【南蛮入侵】 ========================
  {
    key: 'nanman',
    needsTarget: false,
    canUse(engine, actor) {
      return engine.getOtherAliveSeats(actor.seatIndex).length > 0;
    },
    getValidTargets() {
      return [];
    },
    resolve(engine, actor, cardUse, _targetSeat, done) {
      const targets = engine
        .getOtherAliveSeats(actor.seatIndex)
        .filter((s) => engine.canTargetWithCard(engine.getPlayer(s), 'nanman', cardUse));
      const runStep = (idx: number) => {
        if (idx >= targets.length || engine.phase === 'game_over') {
          done();
          return;
        }
        const target = engine.getPlayer(targets[idx]);
        if (!target.alive) {
          runStep(idx + 1);
          return;
        }
        const proceed = () => {
          engine.askWuxie('nanman', '南蛮入侵', target.seatIndex, (nullified) => {
            if (nullified) {
              engine.addLog('info', `【南蛮入侵】对${target.name}的效果被【无懈可击】抵消。`);
              runStep(idx + 1);
              return;
            }
            askStrikesForResponse(
              engine,
              target,
              1,
              '南蛮入侵',
              () => runStep(idx + 1),
              () => {
                engine.applyDamage(
                  target.seatIndex,
                  actor.seatIndex,
                  1,
                  cardUse.sourceCards,
                  'normal',
                  'nanman',
                  () => runStep(idx + 1),
                );
              },
            );
          });
        };
        const multiHooks =
          targets.length > 1
            ? engine.getEnabledSkills(target).filter((s) => Boolean(s.hooks?.onBecomingMultiTrickTarget))
            : [];
        if (multiHooks.length > 0) {
          multiHooks[0].hooks!.onBecomingMultiTrickTarget!(engine, target, targets, cardUse, proceed);
          return;
        }
        proceed();
      };
      runStep(0);
    },
  },

  // ======================== 【无懈可击】 ========================
  {
    key: 'wuxie',
    needsTarget: false,
    canUse() {
      return false;
    },
    getValidTargets() {
      return [];
    },
    resolve(_engine, _actor, _cardUse, _targetSeat, done) {
      done();
    },
  },
];
