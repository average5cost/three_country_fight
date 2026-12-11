import type { SkillDefinition } from '../types.js';
import { runGuanxing } from './guanxingHelper.js';

export const STD_EXTRA_SKILLS: SkillDefinition[] = [
  // ======================== 曹操/界曹操：护驾（主公技） ========================
  {
    meta: {
      id: 'std_hujia',
      name: '护驾',
      category: 'lord',
      desc: '主公技，当你需要打出一张【闪】时，可令其他魏势力角色依次选择是否替你打出一张【闪】。',
    },
  },

  // ======================== 孙权/界孙权：救援（主公技） ========================
  {
    meta: {
      id: 'std_jiuyuan',
      name: '救援',
      category: 'lord',
      desc: '主公技，锁定技，其他吴势力角色对你使用【桃】时，你额外回复 1 点体力。',
    },
  },

  // ======================== 标张辽：突袭 ========================
  {
    meta: {
      id: 'std_tuxi',
      name: '突袭',
      category: 'normal',
      desc: '摸牌阶段，你可以放弃摸牌，改为随机获得至多两名其他有手牌的角色各一张手牌。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hand.length > 0);
        if (drawCtx.count <= 0 || targets.length === 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'std_tuxi',
          '突袭',
          `摸牌阶段，是否发动【突袭】放弃摸牌，改为顺走至多 2 名其他角色各 1 张手牌？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            drawCtx.count = 0;
            const enemies = targets.filter((s) => !engine.mode.areAllies(player, engine.getPlayer(s)));
            const chosen = (enemies.length > 0 ? enemies : targets).slice(0, 2);
            engine.recordActionArrow(player.seatIndex, chosen, '突袭', 'skill');
            for (const seat of chosen) {
              const t = engine.getPlayer(seat);
              if (t.hand.length === 0) continue;
              const idx = Math.floor(engine.random() * t.hand.length);
              const [stolen] = engine.removeHandCards(seat, [t.hand[idx].id]);
              if (stolen) player.hand.push(stolen);
            }
            const names = chosen.map((s) => engine.getPlayer(s).name).join('、');
            engine.addLog('skill', `${player.name}发动【突袭】，获得了${names}各 1 张手牌！`);
            next();
          },
        );
      },
    },
  },

  // ======================== 标刘备：仁德、激将 ========================
  {
    meta: {
      id: 'std_rende',
      name: '仁德',
      category: 'normal',
      desc: '出牌阶段，你可以将任意手牌交给一名其他角色；本阶段累计给出达到 2 张时，你回复 1 点体力（限一次）。',
    },
    active: {
      getUsage(engine, player) {
        if (player.hand.length === 0) return null;
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        if (targets.length === 0) return null;
        return {
          skillId: 'std_rende',
          skillName: '仁德',
          minCards: 1,
          maxCards: player.hand.length,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '选择任意手牌交给一名其他角色，本回合累计给满 2 张可回复 1 点体力',
        };
      },
      execute(engine, player, payload, done) {
        const targetSeat = payload.targetSeat ?? engine.getOtherAliveSeats(player.seatIndex)[0];
        if (targetSeat === undefined || payload.handCardIds.length === 0) {
          done();
          return;
        }
        const given = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        const target = engine.getPlayer(targetSeat);
        target.hand.push(...given);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '仁德', 'skill');
        const prev = player.turnFlags.rendeGivenCount;
        player.turnFlags.rendeGivenCount += given.length;
        engine.addLog('skill', `${player.name}发动【仁德】，交给${target.name} ${given.length} 张手牌。`);
        if (prev < 2 && player.turnFlags.rendeGivenCount >= 2 && player.hp < player.maxHp) {
          engine.heal(player.seatIndex, 1);
          engine.addLog('heal', `${player.name}【仁德】累计给牌达 2 张，回复 1 点体力！`);
        }
        done();
      },
    },
  },
  {
    meta: {
      id: 'std_jijiang',
      name: '激将',
      category: 'lord',
      desc: '主公技，当你需要使用【杀】时，可令其他蜀势力角色替你打出一张【杀】。',
    },
    active: {
      getUsage(engine, player) {
        if (!engine.canUseAnotherStrike(player)) return null;
        const shuAllies = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'shu');
        if (shuAllies.length === 0) return null;
        const targets = engine.getOtherAliveSeats(player.seatIndex).filter(
          (s) => engine.getDistance(player.seatIndex, s) <= engine.getAttackRange(player),
        );
        if (targets.length === 0) return null;
        return {
          skillId: 'std_jijiang',
          skillName: '激将',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '主公技：号令其他蜀势力角色替你打出一张【杀】攻击目标',
        };
      },
      execute(engine, player, payload, done) {
        const targetSeat = payload.targetSeat ?? engine.getOtherAliveSeats(player.seatIndex)[0];
        const shuAllies = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'shu');
        let idx = 0;
        const askNext = () => {
          if (idx >= shuAllies.length || engine.phase === 'game_over') {
            engine.addLog('info', `无人响应${player.name}的【激将】。`);
            done();
            return;
          }
          const helper = engine.getPlayer(shuAllies[idx++]);
          const validStrikes = helper.hand.filter((c) => c.key === 'strike').map((c) => c.id);
          if (validStrikes.length === 0) {
            askNext();
            return;
          }
          engine.setPending({
            type: 'ask_strike',
            targetSeat: helper.seatIndex,
            prompt: `${player.name}发动主公技【激将】，是否打出一张【杀】响应？`,
            canCancel: true,
            minCount: 1,
            maxCount: 1,
            validHandCardIds: validStrikes,
            resolve: (res) => {
              if (res.cancel) {
                askNext();
                return;
              }
              const played = engine.consumeResponseCard(helper, res, 'strike');
              if (!played) {
                askNext();
                return;
              }
              engine.deck.putToResolving(played.sourceCards);
              player.turnFlags.strikesUsed += 1;
              player.turnFlags.usedOrPlayedStrike = true;
              engine.recordActionArrow(player.seatIndex, [targetSeat], '激将杀', 'attack');
              engine.addLog('skill', `${helper.name}响应【激将】替${player.name}打出了【杀】！`);
              engine.cardRegistry.get('strike')!.resolve(engine, player, played, targetSeat, () => {
                engine.deck.flushResolvingToDiscard(played.sourceCards.map((c) => c.id));
                done();
              });
            },
          });
        };
        askNext();
      },
    },
  },

  // ======================== 标/界诸葛亮：观星、空城 ========================
  {
    meta: {
      id: 'std_guanxing',
      name: '观星',
      category: 'normal',
      desc: '准备阶段，你可以观看牌堆顶的 X 张牌（X 为存活角色数且至多为 5），将其中任意数量的牌以任意顺序置于牌堆顶，其余以任意顺序置于牌堆底。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        const aliveCount = engine.players.filter((p) => p.alive).length;
        const count = Math.min(5, Math.max(1, aliveCount));
        runGuanxing(engine, player, { skillId: 'std_guanxing', phase: 'prepare', count }, next);
      },
    },
  },
  {
    meta: {
      id: 'jx_guanxing',
      name: '观星',
      category: 'normal',
      desc: '准备阶段，你可以观看牌堆顶的 5 张牌（存活人数 ≤ 3 时改为 3 张），以任意顺序置于牌堆顶或牌堆底；若准备阶段全部置于牌堆底，结束阶段可再发动一次【观星】。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        const aliveCount = engine.players.filter((p) => p.alive).length;
        const count = aliveCount > 3 ? 5 : 3;
        runGuanxing(
          engine,
          player,
          { skillId: 'jx_guanxing', phase: 'prepare', count, canRepeatOnAllBottom: true },
          next,
        );
      },
      onEndPhase(engine, player, next) {
        if (!player.turnFlags.guanxingAllBottom) {
          next();
          return;
        }
        const aliveCount = engine.players.filter((p) => p.alive).length;
        const count = aliveCount > 3 ? 5 : 3;
        runGuanxing(engine, player, { skillId: 'jx_guanxing', phase: 'end', count }, next);
      },
    },
  },
  {
    meta: {
      id: 'std_kongcheng',
      name: '空城',
      category: 'compulsory',
      desc: '锁定技，若你没有手牌，你不能成为【杀】或【决斗】的目标。',
    },
    modifiers: {
      canBeTargetedByCard(_engine, target, cardKey) {
        if (target.hand.length === 0 && (cardKey === 'strike' || cardKey === 'duel')) {
          return false;
        }
        return true;
      },
    },
  },

  // ======================== 标大乔：国色、流离 ========================
  {
    meta: {
      id: 'std_guose',
      name: '国色',
      category: 'normal',
      desc: '你可以将一张方块牌（手牌或方块装备）当【乐不思蜀】使用。',
    },
    conversions: [
      {
        asCardKey: 'lebusishu',
        contexts: ['play'],
        allowEquip: true,
        cardFilter: (engine, player, card) => engine.getEffectiveSuit(card, player) === 'diamond',
        hint: '选择一张方块手牌或方块装备当【乐不思蜀】使用',
      },
    ],
  },
  {
    meta: {
      id: 'std_liuli',
      name: '流离',
      category: 'normal',
      desc: '当你成为【杀】的目标时，你可以弃置一张手牌并令此【杀】转移给你攻击范围内的另一名其他角色。',
    },
    hooks: {
      onBecomingStrikeTarget(engine, attacker, target, strikeCtx, next) {
        if (!target.alive || target.hand.length === 0) {
          next();
          return;
        }
        const candidates = engine
          .getOtherAliveSeats(target.seatIndex)
          .filter(
            (s) =>
              s !== attacker.seatIndex &&
              engine.getDistance(target.seatIndex, s) <= engine.getAttackRange(target) &&
              engine.canTargetWithCard(engine.getPlayer(s), 'strike'),
          );
        if (candidates.length === 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          target.seatIndex,
          'std_liuli',
          '流离',
          `成为${attacker.name}【杀】的目标，是否弃置 1 张手牌发动【流离】将此【杀】转移给其他角色？`,
          (accepted) => {
            if (!accepted || target.hand.length === 0) {
              next();
              return;
            }
            const [dropped] = engine.removeHandCards(target.seatIndex, [target.hand[0].id]);
            if (dropped) engine.deck.discard([dropped]);
            const enemies = candidates.filter((s) => !engine.mode.areAllies(target, engine.getPlayer(s)));
            const newTargetSeat = enemies[0] ?? candidates[0];
            const newTarget = engine.getPlayer(newTargetSeat);
            strikeCtx.cancelled = true;
            engine.recordActionArrow(target.seatIndex, [newTargetSeat], '流离', 'skill');
            engine.addLog('skill', `${target.name}发动【流离】，弃 1 牌将此【杀】转移给了${newTarget.name}！`);
            if (strikeCtx.cardUse) {
              engine.cardRegistry
                .get('strike')!
                .resolve(engine, attacker, strikeCtx.cardUse, newTargetSeat, next);
            } else {
              next();
            }
          },
        );
      },
    },
  },

  // ======================== 标/界孙尚香：结姻 ========================
  {
    meta: {
      id: 'std_jieyin',
      name: '结姻',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置两张手牌并选择一名已受伤的男性角色，你与其各回复 1 点体力。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['std_jieyin'] || player.hand.length < 2) return null;
        const targets = engine.getOtherAliveSeats(player.seatIndex).filter((s) => {
          const p = engine.getPlayer(s);
          return (p.genderOverride ?? p.hero.gender) === 'male' && p.hp < p.maxHp;
        });
        if (targets.length === 0) return null;
        return {
          skillId: 'std_jieyin',
          skillName: '结姻',
          minCards: 2,
          maxCards: 2,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '弃置 2 张手牌，令你与一名已受伤男性角色各回复 1 点体力',
        };
      },
      execute(engine, player, payload, done) {
        if (player.turnFlags.usedSkills['std_jieyin'] || payload.handCardIds.length !== 2) {
          done();
          return;
        }
        const targetSeat = payload.targetSeat;
        if (targetSeat === undefined) {
          done();
          return;
        }
        player.turnFlags.usedSkills['std_jieyin'] = true;
        const dropped = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.discard(dropped);
        engine.heal(player.seatIndex, 1);
        engine.heal(targetSeat, 1);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '结姻', 'skill');
        engine.addLog(
          'heal',
          `${player.name}发动【结姻】，弃 2 牌与${engine.getPlayer(targetSeat).name}各回复 1 点体力！`,
        );
        done();
      },
    },
  },
  // ======================== 标/界貂蝉：离间 ========================
  {
    meta: {
      id: 'std_lijian',
      name: '离间',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置一张牌并选择一名男性角色，令另一名男性角色对其使用一张【决斗】。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['std_lijian'] || player.hand.length === 0) return null;
        const males = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => (engine.getPlayer(s).genderOverride ?? engine.getPlayer(s).hero.gender) === 'male');
        if (males.length < 2) return null;
        return {
          skillId: 'std_lijian',
          skillName: '离间',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: males,
          hint: '弃置 1 张手牌，指定一名男性角色承受另一名男性的【决斗】（至少需 2 名男性）',
        };
      },
      execute(engine, player, payload, done) {
        if (player.turnFlags.usedSkills['std_lijian'] || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        const males = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => (engine.getPlayer(s).genderOverride ?? engine.getPlayer(s).hero.gender) === 'male');
        const targetSeat = payload.targetSeat ?? males[0];
        const initiatorSeat = males.find((s) => s !== targetSeat);
        if (targetSeat === undefined || initiatorSeat === undefined) {
          done();
          return;
        }
        player.turnFlags.usedSkills['std_lijian'] = true;
        const dropped = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.discard(dropped);
        const initiator = engine.getPlayer(initiatorSeat);
        const target = engine.getPlayer(targetSeat);
        engine.recordActionArrow(initiatorSeat, [targetSeat], '离间决斗', 'trick');
        engine.addLog('skill', `${player.name}发动【离间】，令${initiator.name}对${target.name}发起【决斗】！`);
        engine.cardRegistry.get('duel')!.resolve(
          engine,
          initiator,
          {
            asCardKey: 'duel',
            asCardName: '决斗',
            sourceCards: [],
            effectiveSuit: 'none',
            effectiveColor: 'none',
            nature: 'normal',
            skillId: 'std_lijian',
            skillName: '离间',
          },
          targetSeat,
          done,
        );
      },
    },
  },
];
