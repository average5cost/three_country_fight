import type { CardUse } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const EXP_SHU3_SKILLS: SkillDefinition[] = [
  // ======================== 界姜维：挑衅、志继（觉醒技 -> 观星） ========================
  {
    meta: {
      id: 'jx_tiaoxin',
      name: '挑衅',
      category: 'normal',
      desc: '出牌阶段限一次，选择一名攻击范围内含有你的其他角色，其须对你使用一张【杀】，否则你弃置其一张牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['jx_tiaoxin']) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getDistance(s, player.seatIndex) <= engine.getAttackRange(engine.getPlayer(s)));
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_tiaoxin',
          skillName: '挑衅',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '选择一名攻击范围内含有你的角色，逼其出【杀】否则拆其 1 牌',
        };
      },
      execute(engine, player, payload, done) {
        const seat = payload.targetSeat ?? engine.getOtherAliveSeats(player.seatIndex)[0];
        if (seat === undefined) { done(); return; }
        player.turnFlags.usedSkills['jx_tiaoxin'] = true;
        const target = engine.getPlayer(seat);
        engine.recordActionArrow(player.seatIndex, [seat], '挑衅', 'skill');
        const strikes = target.hand.filter((c) => c.key === 'strike').map((c) => c.id);
        const discardOne = () => {
          if (engine.getTargetZoneOptions(seat, false).length === 0) { done(); return; }
          engine.requestChooseTargetCard(
            player.seatIndex,
            seat,
            `【挑衅】：${target.name}未出【杀】，请弃置其一张牌`,
            (picked) => {
              if (picked) {
                engine.discardCardsWithNotify(seat, [picked]);
                engine.addLog('skill', `${player.name}发动【挑衅】，弃置了${target.name}的 1 张牌！`);
              }
              done();
            },
            false,
          );
        };
        if (strikes.length === 0) { discardOne(); return; }
        engine.setPending({
          type: 'ask_strike',
          targetSeat: seat,
          prompt: `${player.name}对你发动【挑衅】，是否打出一张【杀】攻击之？否则被弃 1 牌`,
          canCancel: true,
          minCount: 1,
          maxCount: 1,
          validHandCardIds: strikes,
          resolve: (res) => {
            if (res.cancel) { discardOne(); return; }
            const played = engine.consumeResponseCard(target, res, 'strike');
            if (!played) { discardOne(); return; }
            engine.deck.putToResolving(played.sourceCards);
            engine.addLog('skill', `${target.name}响应【挑衅】向${player.name}打出【杀】！`);
            engine.cardRegistry.get('strike')!.resolve(engine, target, played, player.seatIndex, () => {
              engine.deck.flushResolvingToDiscard(played.sourceCards.map((c) => c.id));
              done();
            });
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'jx_zhiji',
      name: '志继',
      category: 'awakening',
      desc: '觉醒技，准备阶段，若你没有手牌，你回复 1 点体力或摸 2 张牌，减 1 点体力上限并永久获得【观星】。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if (player.usedLimitedSkills.has('jx_zhiji') || player.hand.length > 0) {
          next();
          return;
        }
        player.usedLimitedSkills.add('jx_zhiji');
        const opts =
          player.hp < player.maxHp
            ? [
                { id: 'draw', label: '摸两张牌' },
                { id: 'heal', label: '回复 1 点体力' },
              ]
            : [{ id: 'draw', label: '摸两张牌' }];
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: '觉醒技【志继】触发！请选择回复 1 点体力或摸 2 张牌（随后减 1 体力上限并获得【观星】）',
          canCancel: false,
          skillId: 'jx_zhiji',
          skillName: '志继',
          options: opts,
          resolve: (res) => {
            if (res.optionId === 'heal') engine.heal(player.seatIndex, 1);
            else engine.drawCards(player.seatIndex, 2);
            player.maxHp = Math.max(1, player.maxHp - 1);
            player.hp = Math.min(player.hp, player.maxHp);
            engine.acquireSkill(player.seatIndex, 'jx_guanxing', 'acquired');
            engine.addLog('skill', `${player.name}触发觉醒技【志继】！减 1 体力上限并永久获得【观星】！`);
            next();
          },
        });
      },
    },
  },

  // ======================== 界关兴张苞：父魂 ========================
  {
    meta: {
      id: 'jx_fuhun',
      name: '父魂',
      category: 'normal',
      desc: '出牌阶段，你可以将两张牌当【杀】使用；当你于出牌阶段内使用【杀】造成伤害后，你本回合获得【武圣】和【咆哮】。',
    },
    active: {
      getUsage(engine, player) {
        if (!engine.canUseAnotherStrike(player)) return null;
        const totalCards = player.hand.length + engine.getTargetZoneOptions(player.seatIndex, false).filter((o) => o.zone !== 'hand').length;
        if (totalCards < 2) return null;
        const targets = engine.cardRegistry.get('strike')!.getValidTargets(engine, player);
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_fuhun',
          skillName: '父魂',
          minCards: 2,
          maxCards: 2,
          allowEquip: true,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: (['weapon', 'armor', 'horsePlus', 'horseMinus'] as const).filter((s) => Boolean(player.equip[s])),
          needsTarget: true,
          validTargetSeats: targets,
          hint: '选择 2 张牌（手牌或装备）当一张【杀】使用',
        };
      },
      execute(engine, player, payload, done) {
        const targetSeat = payload.targetSeat ?? engine.cardRegistry.get('strike')!.getValidTargets(engine, player)[0];
        if (targetSeat === undefined) { done(); return; }
        const sources = [...engine.removeHandCards(player.seatIndex, payload.handCardIds)];
        for (const slot of payload.equipSlots) {
          const eq = engine.removeEquipCard(player.seatIndex, slot);
          if (eq) sources.push(eq);
        }
        if (sources.length < 2) { done(); return; }
        engine.deck.putToResolving(sources);
        player.turnFlags.strikesUsed += 1;
        player.turnFlags.usedOrPlayedStrike = true;
        const cardUse: CardUse = {
          asCardKey: 'strike',
          asCardName: '杀',
          sourceCards: sources,
          effectiveSuit: 'none',
          effectiveColor: sources.every((c) => c.color === 'red') ? 'red' : sources.every((c) => c.color === 'black') ? 'black' : 'none',
          nature: 'normal',
          skillId: 'jx_fuhun',
          skillName: '父魂',
        };
        engine.recordActionArrow(player.seatIndex, [targetSeat], '父魂杀', 'attack');
        engine.recordTableCard(player.seatIndex, cardUse, `→ ${engine.getPlayer(targetSeat).name}`);
        engine.cardRegistry.get('strike')!.resolve(engine, player, cardUse, targetSeat, () => {
          engine.deck.flushResolvingToDiscard(sources.map((c) => c.id));
          done();
        });
      },
    },
    hooks: {
      onDamageDealt(engine, source, event, next) {
        if (engine.phase === 'play' && engine.currentSeat === source.seatIndex && event.viaCardKey === 'strike') {
          engine.acquireSkill(source.seatIndex, 'std_wusheng', 'acquired', true);
          engine.acquireSkill(source.seatIndex, 'std_paoxiao', 'acquired', true);
          engine.addLog('skill', `${source.name}触发【父魂】，本回合获得【武圣】与【咆哮】！`);
        }
        next();
      },
    },
  },
];
