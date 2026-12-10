import { formatRank, SUIT_SYMBOL } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const WEI_SKILLS: SkillDefinition[] = [
  // ======================== 标曹操：奸雄 ========================
  {
    meta: {
      id: 'std_jianxiong',
      name: '奸雄',
      category: 'normal',
      desc: '当你受到伤害后，你可以获得造成此伤害的牌。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        const claimIds = event.sourceCards.map((c) => c.id);
        if (!target.alive || claimIds.length === 0 || !engine.deck.canClaimCards(claimIds)) {
          next();
          return;
        }
        const names = event.sourceCards.map((c) => `【${c.name}】`).join('、');
        engine.requestConfirmSkill(
          target.seatIndex,
          'std_jianxiong',
          '奸雄',
          `受到伤害，是否发动【奸雄】获得${names}？`,
          (accepted) => {
            if (accepted) {
              const claimed = engine.deck.claimCards(claimIds);
              if (claimed.length > 0) {
                target.hand.push(...claimed);
                engine.addLog('skill', `${target.name}发动【奸雄】，获得了${names}。`);
              }
            }
            next();
          },
        );
      },
    },
  },

  // ======================== 界曹操：奸雄 ========================
  {
    meta: {
      id: 'jx_jianxiong',
      name: '奸雄',
      category: 'normal',
      desc: '当你受到伤害后，你可以获得造成此伤害的牌并摸一张牌。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if (!target.alive) {
          next();
          return;
        }
        const claimIds = event.sourceCards.map((c) => c.id);
        const canClaim = claimIds.length > 0 && engine.deck.canClaimCards(claimIds);
        const names = event.sourceCards.map((c) => `【${c.name}】`).join('、');
        const prompt = canClaim
          ? `受到伤害，是否发动界【奸雄】获得${names}并摸 1 张牌？`
          : '受到伤害，是否发动界【奸雄】摸 1 张牌？';

        engine.requestConfirmSkill(target.seatIndex, 'jx_jianxiong', '奸雄', prompt, (accepted) => {
          if (accepted) {
            if (canClaim) {
              const claimed = engine.deck.claimCards(claimIds);
              if (claimed.length > 0) {
                target.hand.push(...claimed);
              }
            }
            engine.drawCards(target.seatIndex, 1);
            engine.addLog(
              'skill',
              `${target.name}发动界【奸雄】${canClaim ? `，获得${names}并` : '，'}摸了 1 张牌。`,
            );
          }
          next();
        });
      },
    },
  },

  // ======================== 标司马懿：反馈、鬼才 ========================
  {
    meta: {
      id: 'std_fankui',
      name: '反馈',
      category: 'normal',
      desc: '当你受到伤害后，你可以获得伤害来源的一张牌。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if (!target.alive || event.sourceSeat === null || event.sourceSeat === target.seatIndex) {
          next();
          return;
        }
        const source = engine.getPlayer(event.sourceSeat);
        if (!source.alive || engine.getTargetZoneOptions(source.seatIndex).length === 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          target.seatIndex,
          'std_fankui',
          '反馈',
          `受到${source.name}的伤害，是否发动【反馈】获得其 1 张牌？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            engine.recordActionArrow(target.seatIndex, [source.seatIndex], '反馈', 'skill');
            engine.requestChooseTargetCard(
              target.seatIndex,
              source.seatIndex,
              `【反馈】：请选择获得 ${source.name} 的一张牌`,
              (picked) => {
                if (picked) {
                  target.hand.push(picked);
                  engine.addLog('skill', `${target.name}发动【反馈】，获得了${source.name}的 1 张牌。`);
                }
                next();
              },
            );
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'std_guicai',
      name: '鬼才',
      category: 'normal',
      desc: '在一名角色的判定牌生效前，你可以打出一张手牌代替之。',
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
          prompt: `【鬼才】：${judgedPlayer.name} 的判定牌为 ${judgeText}，可打出一张手牌代替之，或点击跳过`,
          canCancel: true,
          minCount: 1,
          maxCount: 1,
          validHandCardIds: owner.hand.map((c) => c.id),
          skillId: 'std_guicai',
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

  // ======================== 标夏侯惇：刚烈 ========================
  {
    meta: {
      id: 'std_ganglie',
      name: '刚烈',
      category: 'normal',
      desc: '当你受到伤害后，你可以进行判定，若结果不为红桃，则伤害来源选择一项：1.弃置两张手牌；2.受到你造成的1点伤害。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if (!target.alive || event.sourceSeat === null || event.sourceSeat === target.seatIndex) {
          next();
          return;
        }
        const source = engine.getPlayer(event.sourceSeat);
        if (!source.alive) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          target.seatIndex,
          'std_ganglie',
          '刚烈',
          `受到${source.name}的伤害，是否发动【刚烈】进行判定？`,
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            engine.recordActionArrow(target.seatIndex, [source.seatIndex], '刚烈', 'skill');
            engine.addLog('skill', `${target.name}发动了【刚烈】！`);
            engine.runJudge(target.seatIndex, '刚烈', (result) => {
              if (result.suit === 'heart' || !source.alive) {
                engine.addLog('judge', `【刚烈】判定结果为红桃，未生效。`);
                next();
                return;
              }
              if (source.hand.length < 2) {
                engine.addLog('skill', `${source.name}手牌不足 2 张，受到【刚烈】1 点伤害！`);
                engine.applyDamage(source.seatIndex, target.seatIndex, 1, [], 'normal', undefined, next);
                return;
              }
              engine.setPending({
                type: 'discard_cards',
                targetSeat: source.seatIndex,
                prompt: `【刚烈】生效！请弃置 2 张手牌，或点击放弃承受 1 点伤害`,
                canCancel: true,
                minCount: 2,
                maxCount: 2,
                validHandCardIds: source.hand.map((c) => c.id),
                skillId: 'std_ganglie',
                skillName: '刚烈',
                resolve: (payload) => {
                  if (payload.cancel || !payload.handCardIds || payload.handCardIds.length !== 2) {
                    engine.addLog('skill', `${source.name}选择承受【刚烈】1 点伤害！`);
                    engine.applyDamage(source.seatIndex, target.seatIndex, 1, [], 'normal', undefined, next);
                    return;
                  }
                  const removed = engine.removeHandCards(source.seatIndex, payload.handCardIds);
                  engine.deck.discard(removed);
                  engine.addLog('action', `${source.name}弃置了 2 张手牌以抵挡【刚烈】。`);
                  next();
                },
              });
            });
          },
        );
      },
    },
  },

  // ======================== 界夏侯惇：刚烈 ========================
  {
    meta: {
      id: 'jx_ganglie',
      name: '刚烈',
      category: 'normal',
      desc: '当你受到1点伤害后，你可以进行判定：若结果为红色，你对伤害来源造成1点伤害；若为黑色，你弃置其一张牌。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if (!target.alive || event.sourceSeat === null || event.sourceSeat === target.seatIndex) {
          next();
          return;
        }
        const source = engine.getPlayer(event.sourceSeat);
        const runTimes = (remaining: number) => {
          if (remaining <= 0 || !target.alive || !source.alive) {
            next();
            return;
          }
          engine.requestConfirmSkill(
            target.seatIndex,
            'jx_ganglie',
            '刚烈',
            `是否发动界【刚烈】进行判定？（剩 ${remaining} 次）`,
            (accepted) => {
              if (!accepted) {
                next();
                return;
              }
              engine.recordActionArrow(target.seatIndex, [source.seatIndex], '刚烈', 'skill');
              engine.addLog('skill', `${target.name}发动了界【刚烈】！`);
              engine.runJudge(target.seatIndex, '界刚烈', (result) => {
                if (!source.alive) {
                  next();
                  return;
                }
                if (result.color === 'red') {
                  engine.addLog('skill', `界【刚烈】判定为红色，对${source.name}造成 1 点伤害！`);
                  engine.applyDamage(source.seatIndex, target.seatIndex, 1, [], 'normal', undefined, () => {
                    runTimes(remaining - 1);
                  });
                } else {
                  if (engine.getTargetZoneOptions(source.seatIndex).length === 0) {
                    engine.addLog('judge', `界【刚烈】判定为黑色，但${source.name}区域内无牌可弃。`);
                    runTimes(remaining - 1);
                    return;
                  }
                  engine.requestChooseTargetCard(
                    target.seatIndex,
                    source.seatIndex,
                    `界【刚烈】判定为黑色：请选择弃置 ${source.name} 的一张牌`,
                    (picked) => {
                      if (picked) {
                        engine.deck.discard([picked]);
                        engine.addLog('skill', `${target.name}通过界【刚烈】弃置了${source.name}的【${picked.name}】。`);
                      }
                      runTimes(remaining - 1);
                    },
                  );
                }
              });
            },
          );
        };
        runTimes(event.amount);
      },
    },
  },

  // ======================== 标许褚：裸衣 ========================
  {
    meta: {
      id: 'std_luoyi',
      name: '裸衣',
      category: 'normal',
      desc: '摸牌阶段，你可以少摸一张牌。若如此做，本回合你使用【杀】或【决斗】造成的伤害+1。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        if (drawCtx.count <= 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'std_luoyi',
          '裸衣',
          '摸牌阶段，是否发动【裸衣】少摸 1 张牌，令本回合【杀】与【决斗】伤害 +1？',
          (accepted) => {
            if (accepted) {
              drawCtx.count = Math.max(0, drawCtx.count - 1);
              player.turnFlags.luoyiBonus = true;
              engine.addLog('skill', `${player.name}发动【裸衣】，本回合少摸 1 牌，【杀】与【决斗】伤害 +1！`);
            }
            next();
          },
        );
      },
    },
  },

  // ======================== 标郭嘉：天妒、遗计 ========================
  {
    meta: {
      id: 'std_tiandu',
      name: '天妒',
      category: 'normal',
      desc: '当你的判定牌生效后，你可以获得此牌。',
    },
    hooks: {
      onAfterJudge(engine, player, result, next) {
        if (!player.alive || !engine.deck.canClaimCards([result.card.id])) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'std_tiandu',
          '天妒',
          `是否发动【天妒】获得判定牌【${result.card.name}】？`,
          (accepted) => {
            if (accepted) {
              const claimed = engine.deck.claimCards([result.card.id]);
              if (claimed.length > 0) {
                player.hand.push(...claimed);
                engine.addLog('skill', `${player.name}发动【天妒】，获得了判定牌【${result.card.name}】。`);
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
      id: 'std_yiji',
      name: '遗计',
      category: 'normal',
      desc: '当你受到1点伤害后，你可以摸两张牌。',
    },
    hooks: {
      onAfterDamage(engine, target, event, next) {
        if (!target.alive) {
          next();
          return;
        }
        const totalDraw = event.amount * 2;
        engine.requestConfirmSkill(
          target.seatIndex,
          'std_yiji',
          '遗计',
          `受到 ${event.amount} 点伤害，是否发动【遗计】摸 ${totalDraw} 张牌？`,
          (accepted) => {
            if (accepted) {
              engine.drawCards(target.seatIndex, totalDraw);
              engine.addLog('skill', `${target.name}发动【遗计】，摸了 ${totalDraw} 张牌。`);
            }
            next();
          },
        );
      },
    },
  },

  // ======================== 标甄姬：倾国、洛神 ========================
  {
    meta: {
      id: 'std_qingguo',
      name: '倾国',
      category: 'normal',
      desc: '你可以将一张黑色手牌当【闪】使用或打出。',
    },
    conversions: [
      {
        asCardKey: 'dodge',
        contexts: ['ask_dodge'],
        allowEquip: false,
        cardFilter: (engine, player, card) => engine.getEffectiveColor(card, player) === 'black',
        hint: '选择一张黑色手牌当【闪】打出',
      },
    ],
  },
  {
    meta: {
      id: 'std_luoshen',
      name: '洛神',
      category: 'normal',
      desc: '准备阶段，你可以进行判定：若结果为黑色，你获得此牌并可以重复此流程。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        const askContinue = (times: number) => {
          if (!player.alive) {
            next();
            return;
          }
          const prompt =
            times === 0
              ? '准备阶段，是否发动【洛神】进行判定？'
              : '上次【洛神】判定为黑色，是否继续判定？';
          engine.requestConfirmSkill(player.seatIndex, 'std_luoshen', '洛神', prompt, (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            engine.addLog('skill', `${player.name}发动【洛神】进行判定。`);
            engine.runJudge(player.seatIndex, '洛神', (result) => {
              if (result.color === 'black') {
                const claimed = engine.deck.claimCards([result.card.id]);
                if (claimed.length > 0) {
                  player.hand.push(...claimed);
                  engine.addLog(
                    'skill',
                    `【洛神】判定为黑色，${player.name}获得【${result.card.name}】！`,
                  );
                }
                askContinue(times + 1);
              } else {
                engine.addLog('judge', `【洛神】判定为红色，判定结束。`);
                next();
              }
            });
          });
        };
        askContinue(0);
      },
    },
  },
];
