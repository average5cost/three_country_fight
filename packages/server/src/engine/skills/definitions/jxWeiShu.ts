import { formatRank, SUIT_NAME, SUIT_SYMBOL } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const JX_WEI_SHU_SKILLS: SkillDefinition[] = [
  // ======================== 界司马懿：反馈（每点1次）、鬼才（含装备） ========================
  {
    meta: {
      id: 'jx_fankui',
      name: '反馈',
      category: 'normal',
      desc: '当你受到 1 点伤害后，你可以获得伤害来源的一张牌。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if (!target.alive || event.sourceSeat === null || event.sourceSeat === target.seatIndex) {
          next();
          return;
        }
        const source = engine.getPlayer(event.sourceSeat);
        const loop = (rem: number) => {
          if (rem <= 0 || !target.alive || !source.alive || engine.getTargetZoneOptions(source.seatIndex).length === 0) {
            next();
            return;
          }
          engine.requestConfirmSkill(
            target.seatIndex,
            'jx_fankui',
            '反馈',
            `是否发动界【反馈】获得${source.name} 1 张牌？（剩 ${rem} 次）`,
            (accepted) => {
              if (!accepted) {
                next();
                return;
              }
              engine.recordActionArrow(target.seatIndex, [source.seatIndex], '反馈', 'skill');
              engine.requestChooseTargetCard(
                target.seatIndex,
                source.seatIndex,
                `界【反馈】：请选择获得 ${source.name} 的一张牌`,
                (picked) => {
                  if (picked) {
                    target.hand.push(picked);
                    engine.addLog('skill', `${target.name}发动界【反馈】，获得了${source.name}的 1 张牌。`);
                  }
                  loop(rem - 1);
                },
              );
            },
          );
        };
        loop(event.amount);
      },
    },
  },
  {
    meta: {
      id: 'jx_guicai',
      name: '鬼才',
      category: 'normal',
      desc: '在一名角色的判定牌生效前，你可以打出一张手牌或装备牌代替之。',
    },
    hooks: {
      onModifyJudge(engine, owner, judgedSeat, judgeCard, onReplace, onSkip) {
        if (!owner.alive || owner.hand.length === 0) {
          onSkip();
          return;
        }
        const judgedPlayer = engine.getPlayer(judgedSeat);
        const judgeText = `${SUIT_SYMBOL[judgeCard.suit]}${formatRank(judgeCard.rank)}【${judgeCard.name}】`;
        engine.setPending({
          type: 'modify_judge',
          targetSeat: owner.seatIndex,
          prompt: `界【鬼才】：${judgedPlayer.name} 的判定牌为 ${judgeText}，可打出一张手牌代替之，或点击跳过`,
          canCancel: true,
          minCount: 1,
          maxCount: 1,
          validHandCardIds: owner.hand.map((c) => c.id),
          skillId: 'jx_guicai',
          skillName: '鬼才',
          judgeCard,
          resolve: (payload) => {
            if (payload.cancel || !payload.handCardIds || payload.handCardIds.length !== 1) {
              onSkip();
              return;
            }
            onReplace(payload.handCardIds[0]);
          },
        });
      },
    },
  },
  // ======================== 界夏侯惇：清俭 ========================
  {
    meta: {
      id: 'jx_qingjian',
      name: '清俭',
      category: 'normal',
      desc: '你的手牌上限 +1；结束阶段若你手牌多于体力，可交 1 张手牌给一名其他角色。',
    },
    modifiers: {
      handLimit(_engine, _player, cur) {
        return cur + 1;
      },
    },
  },

  // ======================== 界张辽：突袭 ========================
  {
    meta: {
      id: 'jx_tuxi',
      name: '突袭',
      category: 'normal',
      desc: '摸牌阶段，你可以少摸至多两张牌，改为获得等量手牌数不小于你的其他角色各一张手牌。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hand.length >= player.hand.length && engine.getPlayer(s).hand.length > 0);
        if (drawCtx.count <= 0 || targets.length === 0) {
          next();
          return;
        }
        const stealCount = Math.min(drawCtx.count, targets.length, 2);
        engine.requestConfirmSkill(
          player.seatIndex,
          'jx_tuxi',
          '突袭',
          `摸牌阶段，是否发动界【突袭】少摸 ${stealCount} 牌，顺走 ${stealCount} 名手牌不小于你的角色各 1 牌？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            drawCtx.count = Math.max(0, drawCtx.count - stealCount);
            const enemies = targets.filter((s) => !engine.mode.areAllies(player, engine.getPlayer(s)));
            const chosen = (enemies.length >= stealCount ? enemies : targets).slice(0, stealCount);
            engine.recordActionArrow(player.seatIndex, chosen, '突袭', 'skill');
            for (const seat of chosen) {
              const t = engine.getPlayer(seat);
              const idx = Math.floor(engine.random() * t.hand.length);
              const [stolen] = engine.removeHandCards(seat, [t.hand[idx].id]);
              if (stolen) player.hand.push(stolen);
            }
            engine.addLog('skill', `${player.name}发动界【突袭】，少摸 ${stealCount} 牌并顺走 ${chosen.length} 张手牌！`);
            next();
          },
        );
      },
    },
  },

  // ======================== 界许褚：裸衣 ========================
  {
    meta: {
      id: 'jx_luoyi',
      name: '裸衣',
      category: 'normal',
      desc: '摸牌阶段，你可以放弃摸牌改为亮出牌堆顶三张牌，获得其中基本牌、武器牌和【决斗】；若如此做，本回合【杀】和【决斗】伤害 +1。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        if (drawCtx.count <= 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'jx_luoyi',
          '裸衣',
          '摸牌阶段，是否发动界【裸衣】放弃摸牌，改为亮顶 3 牌获取其中基本牌/武器/决斗且本回合杀/决斗伤害 +1？',
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            drawCtx.count = 0;
            player.turnFlags.luoyiBonus = true;
            const shown = engine.deck.draw(3);
            const keep = shown.filter((c) => c.type === 'basic' || c.subType === 'equip_weapon' || c.key === 'duel');
            const drop = shown.filter((c) => !keep.includes(c));
            player.hand.push(...keep);
            engine.deck.discard(drop);
            engine.addLog(
              'skill',
              `${player.name}发动界【裸衣】，亮出 3 牌获得 ${keep.length} 张牌，本回合杀/决斗伤害 +1！`,
            );
            next();
          },
        );
      },
    },
  },
  // ======================== 界甄姬：洛神（洛神牌不计手牌上限） ========================
  {
    meta: {
      id: 'jx_luoshen',
      name: '洛神',
      category: 'normal',
      desc: '准备阶段，你可以连续判定并获得黑色判定牌；锁定技，你以此法获得的牌本回合不计入手牌上限。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        const askContinue = (times: number) => {
          if (!player.alive) {
            next();
            return;
          }
          engine.requestConfirmSkill(
            player.seatIndex,
            'jx_luoshen',
            '洛神',
            times === 0 ? '准备阶段，是否发动界【洛神】进行判定？' : '上次界【洛神】判定为黑色，是否继续判定？',
            (accepted) => {
              if (!accepted) {
                next();
                return;
              }
              engine.runJudge(player.seatIndex, '界洛神', (result) => {
                if (result.color === 'black') {
                  const claimed = engine.deck.claimCards([result.card.id]);
                  if (claimed.length > 0) {
                    player.hand.push(...claimed);
                    player.turnFlags.extraHandLimit += claimed.length;
                    engine.addLog('skill', `界【洛神】为黑色，${player.name}获得【${result.card.name}】（本回合手牌上限 +1）！`);
                  }
                  askContinue(times + 1);
                } else {
                  engine.addLog('judge', `界【洛神】判定为红色，判定结束。`);
                  next();
                }
              });
            },
          );
        };
        askContinue(0);
      },
    },
  },

  // ======================== 界刘备：仁德 ========================
  {
    meta: {
      id: 'jx_rende',
      name: '仁德',
      category: 'normal',
      desc: '出牌阶段每名角色限一次，交给一名其他角色任意手牌；本阶段累计给出满 2 张时，回复 1 点体力并摸 1 张牌。',
    },
    active: {
      getUsage(engine, player) {
        if (player.hand.length === 0) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => !player.turnFlags.rendeTargetsUsed.includes(s));
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_rende',
          skillName: '仁德',
          minCards: 1,
          maxCards: player.hand.length,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '每名目标限一次交出任意手牌，本回合累计给满 2 张回复 1 点体力并摸 1 牌',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => !player.turnFlags.rendeTargetsUsed.includes(s));
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || payload.handCardIds.length === 0) {
          done();
          return;
        }
        player.turnFlags.rendeTargetsUsed.push(targetSeat);
        const given = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        const target = engine.getPlayer(targetSeat);
        target.hand.push(...given);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '界仁德', 'skill');
        const prev = player.turnFlags.rendeGivenCount;
        player.turnFlags.rendeGivenCount += given.length;
        engine.addLog('skill', `${player.name}发动界【仁德】，交给${target.name} ${given.length} 张手牌。`);
        if (prev < 2 && player.turnFlags.rendeGivenCount >= 2) {
          if (player.hp < player.maxHp) engine.heal(player.seatIndex, 1);
          engine.drawCards(player.seatIndex, 1);
          engine.addLog('heal', `${player.name}界【仁德】给牌达 2 张，回复体力并摸了 1 张牌！`);
        }
        done();
      },
    },
  },
  // ======================== 界关羽：义绝 ========================
  {
    meta: {
      id: 'jx_yijue',
      name: '义绝',
      category: 'normal',
      desc: '出牌阶段限一次，弃置 1 张手牌令一名其他有手牌的角色展示 1 张手牌：黑则封其非锁定技且本回合无法用/打手牌且红桃杀伤+1；红则你获得之。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['jx_yijue'] || player.hand.length === 0) return null;
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hand.length > 0);
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_yijue',
          skillName: '义绝',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '弃置 1 张手牌令一名有手牌的角色亮牌：黑则封技封手牌、红桃杀+1伤；红则拿走此牌',
        };
      },
      execute(engine, player, payload, done) {
        if (player.turnFlags.usedSkills['jx_yijue'] || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        const targets = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => engine.getPlayer(s).hand.length > 0);
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_yijue'] = true;
        const dropped = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.discard(dropped);
        const target = engine.getPlayer(targetSeat);
        engine.recordActionArrow(player.seatIndex, [targetSeat], '义绝', 'skill');
        const idx = Math.floor(engine.random() * target.hand.length);
        const shown = target.hand[idx];
        const cardText = `${SUIT_SYMBOL[shown.suit]}${formatRank(shown.rank)}【${shown.name}】`;
        if (shown.color === 'black') {
          engine.disableNonCompulsorySkills(targetSeat);
          target.turnFlags.yijueNoPlay = true;
          player.turnFlags.yijueHeartBonusSeat = targetSeat;
          engine.addLog('skill', `${player.name}发动【义绝】，${target.name}展示黑色 ${cardText}：本回合封非锁定技且无法出牌，红桃杀伤 +1！`);
        } else {
          const [taken] = engine.removeHandCards(targetSeat, [shown.id]);
          if (taken) player.hand.push(taken);
          engine.addLog('skill', `${player.name}发动【义绝】，${target.name}展示红色 ${cardText}，${player.name}获得此牌！`);
        }
        done();
      },
    },
  },

  // ======================== 界赵云：涯角 ========================
  {
    meta: {
      id: 'jx_yajiao',
      name: '涯角',
      category: 'normal',
      desc: '当你于回合外打出【闪】后，你可以展示牌堆顶一张牌：若为基本牌，你获得之；否则置入弃牌堆。',
    },
    hooks: {
      onAfterDodgePlayed(engine, player, next) {
        if (!player.alive || engine.currentSeat === player.seatIndex) {
          next();
          return;
        }
        const [top] = engine.deck.draw(1);
        if (!top) {
          next();
          return;
        }
        if (top.type === 'basic') {
          player.hand.push(top);
          engine.addLog('skill', `${player.name}触发【涯角】，亮出基本牌【${top.name}】并获得之！`);
        } else {
          engine.deck.discard([top]);
          engine.addLog('skill', `${player.name}触发【涯角】，亮出【${top.name}】（非基本牌），置入弃牌堆。`);
        }
        next();
      },
    },
  },
  // ======================== 界马超：铁骑（封非锁定技 + 需弃同花色牌否则不可闪） ========================
  {
    meta: {
      id: 'jx_tieqi',
      name: '铁骑',
      category: 'normal',
      desc: '当你使用【杀】指定目标后，你可以令其本回合非锁定技失效并进行判定，除非其弃置一张同花色手牌，否则不能使用【闪】响应此【杀】。',
    },
    hooks: {
      onStrikeTargeted(engine, attacker, target, strikeCtx, next) {
        engine.requestConfirmSkill(
          attacker.seatIndex,
          'jx_tieqi',
          '铁骑',
          `对${target.name}出【杀】，是否发动界【铁骑】封其非锁定技并判定？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            engine.disableNonCompulsorySkills(target.seatIndex);
            engine.addLog('skill', `${attacker.name}发动界【铁骑】，封锁了${target.name}本回合的非锁定技！`);
            engine.runJudge(attacker.seatIndex, '界铁骑', (result) => {
              const suitName = SUIT_NAME[result.suit];
              const sameSuitIds = target.hand
                .filter((c) => engine.getEffectiveSuit(c, target) === result.suit)
                .map((c) => c.id);
              if (sameSuitIds.length === 0) {
                strikeCtx.unblockable = true;
                engine.addLog('skill', `${target.name}没有${suitName}手牌可弃，此【杀】不可被【闪】响应！`);
                next();
                return;
              }
              engine.setPending({
                type: 'discard_cards',
                targetSeat: target.seatIndex,
                prompt: `界【铁骑】判定为${suitName}：请弃置 1 张${suitName}手牌，或放弃令此【杀】不可闪避`,
                canCancel: true,
                minCount: 1,
                maxCount: 1,
                validHandCardIds: sameSuitIds,
                skillId: 'jx_tieqi',
                skillName: '铁骑',
                resolve: (res) => {
                  if (res.cancel || !res.handCardIds || res.handCardIds.length !== 1) {
                    strikeCtx.unblockable = true;
                    engine.addLog('skill', `${target.name}放弃弃牌，此【杀】不可被【闪】响应！`);
                  } else {
                    const dropped = engine.removeHandCards(target.seatIndex, res.handCardIds);
                    engine.deck.discard(dropped);
                    engine.addLog('action', `${target.name}弃置了 1 张${suitName}手牌以保留出【闪】资格。`);
                  }
                  next();
                },
              });
            });
          },
        );
      },
    },
  },

  // ======================== 界黄月英：集智 ========================
  {
    meta: {
      id: 'jx_jizhi',
      name: '集智',
      category: 'normal',
      desc: '当你使用普通锦囊牌时，你可以摸一张牌；若摸到基本牌，本回合你的手牌上限 +1。',
    },
    hooks: {
      onCardUsed(engine, player, cardUse, next) {
        const def = engine.getCardDef(cardUse.asCardKey);
        if (def.subType !== 'trick_normal') {
          next();
          return;
        }
        const [drawn] = engine.drawCards(player.seatIndex, 1);
        if (drawn?.type === 'basic') {
          player.turnFlags.extraHandLimit += 1;
          engine.addLog('skill', `${player.name}触发界【集智】摸到基本牌，本回合手牌上限 +1！`);
        } else {
          engine.addLog('skill', `${player.name}触发界【集智】，摸了 1 张牌。`);
        }
        next();
      },
    },
  },
];
