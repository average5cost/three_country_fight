import type { SkillDefinition } from '../types.js';

export const LORDS_WU_WEI_SKILLS: SkillDefinition[] = [
  // ======================== 孙策：激昂、魂姿（觉醒获英姿+英魂）、制霸 ========================
  {
    meta: {
      id: 'shan_jiang',
      name: '激昂',
      category: 'normal',
      desc: '当你使用【决斗】或红色【杀】指定目标后，或成为【决斗】或红色【杀】的目标后，你可以摸一张牌。',
    },
    hooks: {
      canTriggerStrikeTargeted: (_engine, _attacker, _target, ctx) =>
        ctx.cardUse?.effectiveColor === 'red',
      onStrikeTargeted(engine, attacker, _target, ctx, next) {
        if (ctx.cardUse?.effectiveColor !== 'red') {
          next();
          return;
        }
        engine.drawCards(attacker.seatIndex, 1);
        engine.addLog('skill', `${attacker.name}触发【激昂】，摸了 1 张牌！`);
        next();
      },
      onBecomingStrikeTarget(engine, _attacker, target, ctx, next) {
        if (ctx.cardUse?.effectiveColor === 'red' && target.alive) {
          engine.drawCards(target.seatIndex, 1);
          engine.addLog('skill', `${target.name}成为红【杀】目标触发【激昂】，摸了 1 张牌！`);
        }
        next();
      },
      onCardUsed(engine, player, cardUse, next) {
        if (cardUse.asCardKey === 'duel' && player.alive) {
          engine.drawCards(player.seatIndex, 1);
          engine.addLog('skill', `${player.name}使用【决斗】触发【激昂】，摸了 1 张牌！`);
        }
        next();
      },
      onBecomingDuelTarget(engine, _actor, target, next) {
        if (target.alive) {
          engine.drawCards(target.seatIndex, 1);
          engine.addLog('skill', `${target.name}成为【决斗】目标触发【激昂】，摸了 1 张牌！`);
        }
        next();
      },
    },
  },
  {
    meta: {
      id: 'shan_hunzi',
      name: '魂姿',
      category: 'awakening',
      desc: '觉醒技，准备阶段，若你的体力值为 1，你减 1 点体力上限，然后获得【英姿】和【英魂】。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if (player.usedLimitedSkills.has('shan_hunzi') || player.hp !== 1) {
          next();
          return;
        }
        player.usedLimitedSkills.add('shan_hunzi');
        player.maxHp = Math.max(1, player.maxHp - 1);
        player.hp = Math.min(player.hp, player.maxHp);
        engine.acquireSkill(player.seatIndex, 'std_yingzi', 'acquired');
        engine.acquireSkill(player.seatIndex, 'lin_yinghun', 'acquired');
        engine.addLog('skill', `${player.name}觉醒【魂姿】！体力上限 -1，永久获得【英姿】与【英魂】！`);
        next();
      },
    },
  },
  {
    meta: {
      id: 'lin_yinghun',
      name: '英魂',
      category: 'normal',
      desc: '准备阶段，若你已受伤，你可以令一名其他角色摸 X 弃 1（或摸 1 弃 X，X 为你已损失的体力值）。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        const lost = player.maxHp - player.hp;
        const others = engine.getOtherAliveSeats(player.seatIndex);
        if (lost <= 0 || others.length === 0) {
          next();
          return;
        }
        const ally = others.find((s) => engine.mode.areAllies(player, engine.getPlayer(s)));
        const enemy = others.find((s) => !engine.mode.areAllies(player, engine.getPlayer(s)));
        const targetSeat = ally ?? enemy ?? others[0];
        const target = engine.getPlayer(targetSeat);
        const helpful = Boolean(ally !== undefined && ally === targetSeat);
        engine.requestConfirmSkill(
          player.seatIndex,
          'lin_yinghun',
          '英魂',
          helpful
            ? `准备阶段，是否对队友${target.name}发动【英魂】（令其摸 ${lost} 弃 1）？`
            : `准备阶段，是否对${target.name}发动【英魂】（令其摸 1 弃 ${lost}）？`,
          (accepted) => {
            if (accepted) {
              engine.recordActionArrow(player.seatIndex, [targetSeat], '英魂', 'skill');
              if (helpful) {
                engine.drawCards(targetSeat, lost);
                const drop = engine.removeHandCards(targetSeat, target.hand.slice(0, 1).map((c) => c.id));
                engine.deck.discard(drop);
                engine.addLog('skill', `${player.name}对${target.name}发动【英魂】，令其摸 ${lost} 弃 1！`);
              } else {
                engine.drawCards(targetSeat, 1);
                const drop = engine.removeHandCards(targetSeat, target.hand.slice(0, lost).map((c) => c.id));
                engine.deck.discard(drop);
                engine.addLog('skill', `${player.name}对${target.name}发动【英魂】，令其摸 1 弃 ${drop.length}！`);
              }
            }
            next();
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'shan_zhiba',
      name: '制霸',
      category: 'lord',
      desc: '主公技，出牌阶段限一次，你可以与一名其他有手牌的吴势力角色拼点：若你赢，你摸两张牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['shan_zhiba'] || player.hand.length === 0) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter(
            (s) =>
              engine.getPlayer(s).hand.length > 0 &&
              (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'wu',
          );
        if (targets.length === 0) return null;
        return {
          skillId: 'shan_zhiba',
          skillName: '制霸',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '主公技：与一名吴势力角色拼点，赢则摸 2 牌',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter(
            (s) =>
              engine.getPlayer(s).hand.length > 0 &&
              (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'wu',
          );
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || player.turnFlags.usedSkills['shan_zhiba']) {
          done();
          return;
        }
        player.turnFlags.usedSkills['shan_zhiba'] = true;
        engine.recordActionArrow(player.seatIndex, [targetSeat], '制霸拼点', 'skill');
        engine.runPindian(player.seatIndex, targetSeat, (res) => {
          if (res?.initiatorWon && player.alive) {
            engine.drawCards(player.seatIndex, 2);
            engine.addLog('skill', `${player.name}【制霸】拼点获胜，摸了 2 张牌！`);
          }
          done();
        });
      },
    },
  },

  // ======================== 曹丕：行殇、放逐、颂威 ========================
  {
    meta: {
      id: 'lin_xingshang',
      name: '行殇',
      category: 'normal',
      desc: '当其他角色死亡时，你获得其所有手牌与装备牌。',
    },
  },
  {
    meta: {
      id: 'lin_fangzhu',
      name: '放逐',
      category: 'normal',
      desc: '当你受到伤害后，你可以令一名其他角色摸 X 张牌（X 为你已损失的体力值），然后将其武将牌翻面。',
    },
    hooks: {
      onAfterDamage(engine, target, _event, next) {
        const others = engine.getOtherAliveSeats(target.seatIndex);
        if (!target.alive || others.length === 0) {
          next();
          return;
        }
        const lost = Math.max(1, target.maxHp - target.hp);
        const enemies = others.filter((s) => !engine.mode.areAllies(target, engine.getPlayer(s)));
        const victimSeat = enemies[0] ?? others[0];
        const victim = engine.getPlayer(victimSeat);
        engine.requestConfirmSkill(
          target.seatIndex,
          'lin_fangzhu',
          '放逐',
          `受到伤害，是否对${victim.name}发动【放逐】（令其摸 ${lost} 牌并翻面跳过下回合）？`,
          (accepted) => {
            if (accepted && victim.alive) {
              engine.recordActionArrow(target.seatIndex, [victimSeat], '放逐', 'skill');
              engine.drawCards(victimSeat, lost);
              engine.flipPlayer(victimSeat);
              engine.addLog('skill', `${target.name}对${victim.name}发动【放逐】，令其摸 ${lost} 牌并翻面！`);
            }
            next();
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'lin_songwei',
      name: '颂威',
      category: 'lord',
      desc: '主公技，其他魏势力角色的黑色判定牌生效后，该角色可以选择是否令你摸一张牌。',
    },
    hooks: {
      onGlobalJudgeResolved(engine, owner, judgedPlayer, result, next) {
        if (
          !owner.alive ||
          !judgedPlayer.alive ||
          owner.seatIndex === judgedPlayer.seatIndex ||
          (judgedPlayer.factionOverride ?? judgedPlayer.hero.faction) !== 'wei' ||
          result.color !== 'black'
        ) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          judgedPlayer.seatIndex,
          'lin_songwei',
          '颂威',
          `你的黑色判定牌已生效！是否响应主公 ${owner.name} 的主公技【颂威】，令 ${owner.name} 摸 1 张牌？`,
          (accepted) => {
            if (accepted && owner.alive) {
              engine.recordActionArrow(judgedPlayer.seatIndex, [owner.seatIndex], '颂威', 'skill');
              engine.drawCards(owner.seatIndex, 1);
              engine.addLog(
                'skill',
                `${judgedPlayer.name}响应主公技【颂威】，令主公${owner.name}摸了 1 张牌！`,
              );
            } else {
              engine.addLog('info', `${judgedPlayer.name}选择不响应${owner.name}的主公技【颂威】。`);
            }
            next();
          },
        );
      },
    },
  },
  // ======================== 刘禅：享乐、放权、若愚 ========================
  {
    meta: {
      id: 'shan_xiangle',
      name: '享乐',
      category: 'compulsory',
      desc: '锁定技，当你成为【杀】的目标时，此【杀】的使用者须弃置一张基本牌，否则此【杀】对你无效。',
    },
    hooks: {
      onBecomingStrikeTarget(engine, attacker, target, strikeCtx, next) {
        const basics = attacker.hand.filter((c) => c.type === 'basic').map((c) => c.id);
        if (basics.length === 0) {
          strikeCtx.cancelled = true;
          engine.addLog('skill', `${target.name}触发【享乐】，${attacker.name}无基本牌可弃，此【杀】无效！`);
          next();
          return;
        }
        engine.setPending({
          type: 'discard_cards',
          targetSeat: attacker.seatIndex,
          prompt: `【享乐】：请弃置 1 张基本牌，否则你对${target.name}的【杀】无效`,
          canCancel: true,
          minCount: 1,
          maxCount: 1,
          validHandCardIds: basics,
          skillId: 'shan_xiangle',
          skillName: '享乐',
          resolve: (res) => {
            if (res.cancel || !res.handCardIds || res.handCardIds.length !== 1) {
              strikeCtx.cancelled = true;
              engine.addLog('skill', `${attacker.name}放弃弃置基本牌，对${target.name}的【杀】因【享乐】无效！`);
            } else {
              const dropped = engine.removeHandCards(attacker.seatIndex, res.handCardIds);
              engine.deck.discard(dropped);
              engine.addLog('action', `${attacker.name}弃置 1 张基本牌以突破【享乐】。`);
            }
            next();
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'shan_fangquan',
      name: '放权',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置一张手牌并结束出牌阶段，令一名其他角色于本回合结束后获得一个额外回合。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['shan_fangquan'] || player.hand.length === 0) return null;
        const others = engine.getOtherAliveSeats(player.seatIndex);
        if (others.length === 0) return null;
        return {
          skillId: 'shan_fangquan',
          skillName: '放权',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: others,
          hint: '弃置 1 张手牌，令一名其他角色在本回合结束后立刻获得一个额外回合',
        };
      },
      execute(engine, player, payload, done) {
        const others = engine.getOtherAliveSeats(player.seatIndex);
        const targetSeat = payload.targetSeat ?? others[0];
        if (targetSeat === undefined || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        player.turnFlags.usedSkills['shan_fangquan'] = true;
        const dropped = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.discard(dropped);
        engine.scheduleExtraTurn(targetSeat);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '放权', 'skill');
        engine.addLog('skill', `${player.name}发动【放权】，${engine.getPlayer(targetSeat).name}将于本回合结束后获得一个额外回合！`);
        done();
      },
    },
  },
  {
    meta: {
      id: 'shan_ruoyu',
      name: '若愚',
      category: 'lord',
      desc: '主公技·觉醒技，准备阶段，若你的体力值为全场最少（或之一），你加 1 点体力上限、回复 1 点体力并永久获得【激将】。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if (player.usedLimitedSkills.has('shan_ruoyu')) {
          next();
          return;
        }
        const minHp = Math.min(...engine.players.filter((p) => p.alive).map((p) => p.hp));
        if (player.hp > minHp) {
          next();
          return;
        }
        player.usedLimitedSkills.add('shan_ruoyu');
        player.maxHp += 1;
        engine.heal(player.seatIndex, 1);
        engine.acquireSkill(player.seatIndex, 'std_jijiang', 'acquired');
        engine.addLog('skill', `${player.name}觉醒主公技【若愚】！体力上限 +1，回复 1 点体力并获得【激将】！`);
        next();
      },
    },
  },
];
