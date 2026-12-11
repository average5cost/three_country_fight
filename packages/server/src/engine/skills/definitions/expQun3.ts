import type { SkillDefinition } from '../types.js';

export const EXP_QUN3_SKILLS: SkillDefinition[] = [
  // ======================== 贾诩：完杀（锁定技）、乱武（限定技）、帷幕（锁定技） ========================
  {
    meta: {
      id: 'lin_wansha',
      name: '完杀',
      category: 'compulsory',
      desc: '锁定技，你的回合内，除你和处于濒死状态的角色外，其他角色不能使用【桃】。',
    },
  },
  {
    meta: {
      id: 'lin_weimu',
      name: '帷幕',
      category: 'compulsory',
      desc: '锁定技，你不能成为黑色锦囊牌的目标。',
    },
    modifiers: {
      canBeTargetedByCard(engine, _target, cardKey, cardUse) {
        const def = engine.getCardDef(cardKey);
        if (def.type === 'trick' && cardUse?.effectiveColor === 'black') {
          return false;
        }
        return true;
      },
    },
  },
  {
    meta: {
      id: 'lin_luanwu',
      name: '乱武',
      category: 'limited',
      desc: '限定技，出牌阶段，你可令所有其他角色依次选择：对与其距离最近的一名角色使用一张【杀】，否则失去 1 点体力。',
    },
    active: {
      getUsage(engine, player) {
        if (player.usedLimitedSkills.has('lin_luanwu')) return null;
        if (engine.getOtherAliveSeats(player.seatIndex).length === 0) return null;
        return {
          skillId: 'lin_luanwu',
          skillName: '乱武',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '限定技：令所有其他角色依次对最近者出【杀】或失去 1 点体力',
        };
      },
      execute(engine, player, _payload, done) {
        player.usedLimitedSkills.add('lin_luanwu');
        const others = engine.getOtherAliveSeats(player.seatIndex);
        engine.recordActionArrow(player.seatIndex, others, '乱武', 'skill');
        engine.addLog('skill', `${player.name}发动限定技【乱武】！天下大乱，群雄自相残杀！`);

        let idx = 0;
        const stepNext = () => {
          if (engine.phase === 'game_over' || idx >= others.length) { done(); return; }
          const actor = engine.getPlayer(others[idx++]);
          if (!actor.alive) { stepNext(); return; }
          const candidates = engine.getOtherAliveSeats(actor.seatIndex);
          if (candidates.length === 0) { stepNext(); return; }
          const minDist = Math.min(...candidates.map((s) => engine.getDistance(actor.seatIndex, s)));
          const nearest = candidates.filter(
            (s) => engine.getDistance(actor.seatIndex, s) === minDist && engine.canTargetWithCard(engine.getPlayer(s), 'strike'),
          );
          const strikes = actor.hand.filter((c) => c.key === 'strike').map((c) => c.id);
          if (nearest.length === 0 || strikes.length === 0) {
            engine.loseHp(actor.seatIndex, 1, stepNext);
            return;
          }
          const targetSeat = nearest.find((s) => !engine.mode.areAllies(actor, engine.getPlayer(s))) ?? nearest[0];
          const target = engine.getPlayer(targetSeat);
          engine.setPending({
            type: 'ask_strike',
            targetSeat: actor.seatIndex,
            prompt: `【乱武】：是否对距离最近的 ${target.name} 使用一张【杀】？放弃则失去 1 点体力`,
            canCancel: true,
            minCount: 1,
            maxCount: 1,
            validHandCardIds: strikes,
            resolve: (res) => {
              if (res.cancel) { engine.loseHp(actor.seatIndex, 1, stepNext); return; }
              const played = engine.consumeResponseCard(actor, res, 'strike');
              if (!played) { engine.loseHp(actor.seatIndex, 1, stepNext); return; }
              engine.deck.putToResolving(played.sourceCards);
              engine.recordActionArrow(actor.seatIndex, [targetSeat], '乱武杀', 'attack');
              engine.cardRegistry.get('strike')!.resolve(engine, actor, played, targetSeat, () => {
                engine.deck.flushResolvingToDiscard(played.sourceCards.map((c) => c.id));
                stepNext();
              });
            },
          });
        };
        stepNext();
      },
    },
  },
];
