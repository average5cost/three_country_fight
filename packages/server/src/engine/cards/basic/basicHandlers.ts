import type { CardHandler } from '../types.js';
import type { GameEngine } from '../../core/gameEngine.js';
import type { PlayerState } from '../../core/types.js';
import { resolveGuhuoQuestioning } from '../../skills/definitions/guhuoHelper.js';

function resolveDodgeChain(
  engine: GameEngine,
  attacker: PlayerState,
  target: PlayerState,
  remainingDodges: number,
  ignoreArmor: boolean,
  onDodged: () => void,
  onHit: () => void,
): void {
  if (remainingDodges <= 0) {
    onDodged();
    return;
  }

  const askManualDodge = () => {
    const blocked = target.turnFlags.yijueNoPlay || target.turnFlags.lockedByXiongluan;
    const validHand = blocked
      ? []
      : target.hand.filter((c) => c.key === 'dodge').map((c) => c.id);
    const conversions = blocked
      ? []
      : engine.getUsableConversions(target, 'ask_dodge');
    if (validHand.length === 0 && conversions.length === 0) {
      engine.requestBlindWait(
        `等待 ${target.name} 响应【闪】...`,
        () => {
          engine.addLog('info', `${target.name}未打出【闪】。`);
          onHit();
        },
        1200,
        target.seatIndex,
      );
      return;
    }

    const seqHint = remainingDodges > 1 ? `（还需打出 ${remainingDodges} 张【闪】）` : '';
    engine.setPending({
      type: 'ask_dodge',
      targetSeat: target.seatIndex,
      prompt: `${attacker.name}对你使用了【杀】，请打出一张【闪】${seqHint}，或放弃并承受伤害`,
      canCancel: true,
      minCount: 1,
      maxCount: 1,
      validHandCardIds: validHand,
      convertSkills: conversions,
      resolve: (payload) => {
        if (payload.cancel) {
          onHit();
          return;
        }
        if (payload.skillId === 'feng_guhuo' && payload.handCardIds?.[0]) {
          const hidden = target.hand.find((c) => c.id === payload.handCardIds![0]);
          if (hidden) {
            resolveGuhuoQuestioning(
              engine,
              target,
              hidden,
              'dodge',
              '闪',
              () => {
                engine.deck.flushResolvingToDiscard([hidden.id]);
                engine.runAfterDodgeHooks(target, () =>
                  resolveDodgeChain(engine, attacker, target, remainingDodges - 1, ignoreArmor, onDodged, onHit),
                );
              },
              () => askManualDodge(),
            );
            return;
          }
        }
        const played = engine.consumeResponseCard(target, payload, 'dodge');
        if (!played) {
          onHit();
          return;
        }
        engine.recordTableCard(target.seatIndex, played, '抵消【杀】');
        engine.deck.discard(played.sourceCards);
        engine.addLog(
          'action',
          `${target.name}${played.skillName ? `发动【${played.skillName}】` : ''}打出了【闪】。`,
        );
        engine.runAfterDodgeHooks(target, () =>
          resolveDodgeChain(
            engine,
            attacker,
            target,
            remainingDodges - 1,
            ignoreArmor,
            onDodged,
            onHit,
          ),
        );
      },
    });
  };

  // 主公技【护驾】：其他魏势力角色可替主公打出【闪】
  const tryHujiaOrManual = () => {
    const hasHujia = engine.getEnabledSkills(target).some((s) => s.meta.id === 'std_hujia');
    const weiAllies = hasHujia
      ? engine
          .getOtherAliveSeats(target.seatIndex)
          .filter((s) => (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'wei')
      : [];
    if (weiAllies.length === 0) {
      askManualDodge();
      return;
    }
    engine.requestConfirmSkill(
      target.seatIndex,
      'std_hujia',
      '护驾',
      '是否发动主公技【护驾】，请求其他魏势力角色替你打出一张【闪】？',
      (accepted) => {
        if (!accepted) {
          askManualDodge();
          return;
        }
        let idx = 0;
        const askWei = () => {
          if (idx >= weiAllies.length) {
            askManualDodge();
            return;
          }
          const helper = engine.getPlayer(weiAllies[idx++]);
          const dodges = helper.hand.filter((c) => c.key === 'dodge').map((c) => c.id);
          if (dodges.length === 0) {
            askWei();
            return;
          }
          engine.setPending({
            type: 'ask_dodge',
            targetSeat: helper.seatIndex,
            prompt: `${target.name}发动主公技【护驾】，是否打出一张【闪】护驾？`,
            canCancel: true,
            minCount: 1,
            maxCount: 1,
            validHandCardIds: dodges,
            resolve: (res) => {
              if (res.cancel) {
                askWei();
                return;
              }
              const played = engine.consumeResponseCard(helper, res, 'dodge');
              if (!played) {
                askWei();
                return;
              }
              engine.recordTableCard(helper.seatIndex, played, '护驾出闪');
              engine.deck.discard(played.sourceCards);
              engine.addLog('skill', `${helper.name}响应【护驾】，替${target.name}打出了一张【闪】！`);
              resolveDodgeChain(engine, attacker, target, remainingDodges - 1, ignoreArmor, onDodged, onHit);
            },
          });
        };
        askWei();
      },
    );
  };

  // 八卦阵判定优先询问（未被青釭剑无视防具时）
  if (!ignoreArmor && target.equip.armor?.key === 'bagua_array') {
    engine.requestConfirmSkill(
      target.seatIndex,
      'equip_bagua_array',
      '八卦阵',
      `需要打出【闪】，是否发动【八卦阵】进行判定（红色视为打出【闪】）？`,
      (accepted) => {
        if (!accepted) {
          tryHujiaOrManual();
          return;
        }
        engine.addLog('action', `${target.name}发动了防具【八卦阵】！`);
        engine.runJudge(target.seatIndex, '八卦阵', (result) => {
          if (result.color === 'red') {
            engine.addLog('judge', `【八卦阵】判定为红色，视为打出一张【闪】！`);
            resolveDodgeChain(
              engine,
              attacker,
              target,
              remainingDodges - 1,
              ignoreArmor,
              onDodged,
              onHit,
            );
          } else {
            engine.addLog('judge', `【八卦阵】判定为黑色，未能生效。`);
            tryHujiaOrManual();
          }
        });
      },
    );
    return;
  }

  tryHujiaOrManual();
}

export const BASIC_CARD_HANDLERS: CardHandler[] = [
  // ======================== 【杀】 ========================
  {
    key: 'strike',
    needsTarget: true,
    canUse(engine, actor, cardUse) {
      if (!engine.canUseAnotherStrike(actor, cardUse)) return false;
      return this.getValidTargets(engine, actor, cardUse).length > 0;
    },
    getValidTargets(engine, actor, cardUse) {
      const normalLeft = actor.turnFlags.strikesUsed < engine.getStrikeLimit(actor);
      const isFreeSuit =
        Boolean(cardUse && cardUse.effectiveSuit !== 'none' && actor.turnFlags.unlimitedSuits.includes(cardUse.effectiveSuit));
      const isFreeQiangwu = Boolean(
        cardUse &&
          actor.turnFlags.qiangwuRank !== undefined &&
          cardUse.sourceCards.length === 1 &&
          cardUse.sourceCards[0].rank > actor.turnFlags.qiangwuRank,
      );
      return engine.getOtherAliveSeats(actor.seatIndex).filter((seat) => {
        if (actor.turnFlags.blockedTargetSeats.includes(seat)) return false;
        if (!normalLeft && !isFreeSuit && !isFreeQiangwu && actor.turnFlags.xiongluanTargetSeat !== seat) {
          return false;
        }
        const target = engine.getPlayer(seat);
        if (!engine.canTargetWithCard(target, 'strike', cardUse)) return false;
        if (cardUse && engine.ignoresStrikeDistance(actor, cardUse, seat)) return true;
        return engine.getDistance(actor.seatIndex, seat) <= engine.getAttackRange(actor);
      });
    },
    resolve(engine, actor, cardUse, targetSeat, done) {
      const target =
        targetSeat !== undefined
          ? engine.getPlayer(targetSeat)
          : engine.getPlayer(this.getValidTargets(engine, actor, cardUse)[0]);
      if (!target || !target.alive) {
        done();
        return;
      }

      const strikeCtx: { unblockable: boolean; cancelled?: boolean; cardUse?: typeof cardUse } = {
        unblockable: false,
        cardUse,
      };

      // 界黄盖【诈降】：出牌阶段红杀不可被闪响应
      if (actor.turnFlags.zhaxiangActive && cardUse.effectiveColor === 'red') {
        strikeCtx.unblockable = true;
        engine.addLog('skill', `【诈降】效果生效，此红色【杀】不可被【闪】响应！`);
      }

      const afterTargetedHooks = () => {
        const ignoreArmor = actor.equip.weapon?.key === 'qinggang_sword';
        if (ignoreArmor && target.equip.armor) {
          engine.addLog('action', `${actor.name}装备【青釭剑】，无视${target.name}的防具【${target.equip.armor.name}】！`);
        }

        // 仁王盾：黑色杀无效
        if (
          !ignoreArmor &&
          target.equip.armor?.key === 'renwang_shield' &&
          cardUse.effectiveColor === 'black'
        ) {
          engine.addLog('action', `${target.name}的【仁王盾】生效，此黑色【杀】无效！`);
          done();
          return;
        }

        const dealStrikeDamage = () => {
          const heartYijueBonus =
            actor.turnFlags.yijueHeartBonusSeat === target.seatIndex &&
            cardUse.effectiveSuit === 'heart'
              ? 1
              : 0;
          const jiuExtra = actor.turnFlags.jiuBonus;
          actor.turnFlags.jiuBonus = 0;
          const damageAmount =
            1 + (actor.turnFlags.luoyiBonus ? 1 : 0) + jiuExtra + heartYijueBonus;
          engine.applyDamage(
            target.seatIndex,
            actor.seatIndex,
            damageAmount,
            cardUse.sourceCards,
            cardUse.nature,
            'strike',
            done,
          );
        };

        if (strikeCtx.unblockable) {
          dealStrikeDamage();
          return;
        }

        const requiredDodges = engine.getRequiredDodgesForStrike(actor, target);
        if (requiredDodges > 1) {
          engine.addLog('skill', `${actor.name}触发【无双】，${target.name}须连续打出 ${requiredDodges} 张【闪】！`);
        }

        resolveDodgeChain(
          engine,
          actor,
          target,
          requiredDodges,
          ignoreArmor,
          () => {
            engine.addLog('info', `${target.name}成功闪避了【杀】。`);
            done();
          },
          dealStrikeDamage,
        );
      };

      engine.runStrikeTargetedHooks(actor, target, strikeCtx, () => {
        if (strikeCtx.cancelled || !target.alive) {
          done();
          return;
        }
        engine.runBecomingStrikeTargetHooks(actor, target, strikeCtx, () => {
          if (strikeCtx.cancelled || !target.alive) {
            done();
            return;
          }
          afterTargetedHooks();
        });
      });
    },
  },

  // ======================== 【闪】 ========================
  {
    key: 'dodge',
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

  // ======================== 【桃】 ========================
  {
    key: 'peach',
    needsTarget: false,
    canUse(_engine, actor) {
      return actor.hp < actor.maxHp;
    },
    getValidTargets() {
      return [];
    },
    resolve(engine, actor, _cardUse, _targetSeat, done) {
      engine.heal(actor.seatIndex, 1);
      engine.addLog('heal', `${actor.name}使用【桃】，回复了 1 点体力（当前 ${actor.hp}/${actor.maxHp}）。`);
      done();
    },
  },
];
