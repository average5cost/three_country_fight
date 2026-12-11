import type { SkillDefinition } from '../types.js';

export const EXP_QUN2B_SKILLS: SkillDefinition[] = [
  // ======================== 孔融：名士（锁定技）、礼让 ========================
  {
    meta: {
      id: 'sp_mingshi',
      name: '名士',
      category: 'compulsory',
      desc: '锁定技，当你受到伤害后，若你有「谦」标记，伤害来源须弃置一张牌：若为黑色你获得之，若为红色你回复 1 点体力。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if ((target.marks['qian'] ?? 0) <= 0 || event.sourceSeat === null) {
          next();
          return;
        }
        const source = engine.getPlayer(event.sourceSeat);
        if (!source?.alive || source.hand.length === 0) {
          next();
          return;
        }
        engine.setPending({
          type: 'discard_cards',
          targetSeat: source.seatIndex,
          prompt: `${target.name}触发锁定技【名士】，请弃置 1 张手牌（黑色归孔融，红色令孔融回 1 血）`,
          canCancel: false,
          minCount: 1,
          maxCount: 1,
          validHandCardIds: source.hand.map((c) => c.id),
          resolve: (res) => {
            const cid = res.handCardIds?.[0] ?? source.hand[0].id;
            const [card] = engine.removeHandCards(source.seatIndex, [cid]);
            if (card) {
              if (card.color === 'black') {
                target.hand.push(card);
                engine.addLog('skill', `${target.name}触发【名士】，获得了${source.name}弃置的黑色牌【${card.name}】！`);
              } else {
                engine.discardCardsWithNotify(source.seatIndex, [card]);
                engine.heal(target.seatIndex, 1);
                engine.addLog('skill', `${target.name}触发【名士】，因${source.name}弃置红色牌而回复 1 点体力！`);
              }
            }
            next();
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'sp_lirang',
      name: '礼让',
      category: 'normal',
      desc: '其他角色摸牌阶段开始时，若你无「谦」标记，可令其多摸 2 张牌并获得「谦」；其弃牌阶段结束时你获得其至多 2 张弃牌；你准备阶段跳过摸牌并移去「谦」。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        if ((player.marks['qian'] ?? 0) > 0) {
          player.marks['qian'] = 0;
          player.turnFlags.skipDrawPhase = true;
          engine.addLog('skill', `${player.name}移去「谦」标记，跳过本回合摸牌阶段。`);
        }
        next();
      },
      onGlobalDrawPhaseStart(engine, owner, actor, drawCtx, next) {
        if (owner.seatIndex === actor.seatIndex || (owner.marks['qian'] ?? 0) > 0 || drawCtx.count <= 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          owner.seatIndex,
          'sp_lirang',
          '礼让',
          `${actor.name}摸牌阶段开始，是否发动【礼让】令其多摸 2 张牌并获得「谦」标记？`,
          (accepted) => {
            if (accepted) {
              drawCtx.count += 2;
              owner.marks['qian'] = 1;
              actor.turnFlags.lirangSponsorSeat = owner.seatIndex;
              engine.recordActionArrow(owner.seatIndex, [actor.seatIndex], '礼让', 'skill');
              engine.addLog('skill', `${owner.name}发动【礼让】，令${actor.name}额外摸 2 张牌并获得「谦」标记！`);
            }
            next();
          },
        );
      },
      onGlobalDiscardEnd(engine, owner, actor, discarded, next) {
        if (actor.turnFlags.lirangSponsorSeat !== owner.seatIndex || discarded.length === 0) {
          next();
          return;
        }
        const availIds = discarded.map((c) => c.id).filter((id) => engine.deck.canClaimCards([id])).slice(0, 2);
        if (availIds.length > 0) {
          const claimed = engine.deck.claimCards(availIds);
          owner.hand.push(...claimed);
          engine.addLog('skill', `${owner.name}【礼让】回收了${actor.name}弃置的 ${claimed.length} 张牌！`);
        }
        next();
      },
    },
  },
];
