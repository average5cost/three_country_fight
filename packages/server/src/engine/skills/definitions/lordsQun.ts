import { formatRank, SUIT_SYMBOL } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const LORDS_QUN_SKILLS: SkillDefinition[] = [
  // ======================== 董卓：酒池、肉林、崩坏、暴虐 ========================
  {
    meta: {
      id: 'lin_jiuchi',
      name: '酒池',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置一张黑桃手牌当作饮【酒】，本回合你的下一张【杀】伤害 +1。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['lin_jiuchi']) return null;
        const spades = player.hand
          .filter((c) => engine.getEffectiveSuit(c, player) === 'spade')
          .map((c) => c.id);
        if (spades.length === 0) return null;
        return {
          skillId: 'lin_jiuchi',
          skillName: '酒池',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: spades,
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '弃置 1 张黑桃手牌，本回合下张【杀】伤害 +1（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        if (player.turnFlags.usedSkills['lin_jiuchi'] || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        player.turnFlags.usedSkills['lin_jiuchi'] = true;
        const dropped = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.discard(dropped);
        player.turnFlags.jiuBonus += 1;
        engine.addLog('skill', `${player.name}发动【酒池】，本回合下一张【杀】伤害 +1！`);
        done();
      },
    },
  },
  {
    meta: {
      id: 'lin_roulin',
      name: '肉林',
      category: 'compulsory',
      desc: '锁定技，你对女性角色、女性角色对你使用【杀】时，均需连续使用两张【闪】才能抵消。',
    },
    modifiers: {
      requiredDodgesForStrike(_engine, attacker, target) {
        const targetFemale = (target.genderOverride ?? target.hero.gender) === 'female';
        return targetFemale ? 2 : 1;
      },
    },
  },
  {
    meta: {
      id: 'lin_benghuai',
      name: '崩坏',
      category: 'compulsory',
      desc: '锁定技，结束阶段，若你不是体力值最少的角色，你须选择失去 1 点体力或减 1 点体力上限。',
    },
    hooks: {
      onEndPhase(engine, player, next) {
        const minHp = Math.min(...engine.players.filter((p) => p.alive).map((p) => p.hp));
        if (!player.alive || player.hp <= minHp) {
          next();
          return;
        }
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: '锁定技【崩坏】：你不是体力值最少的角色，请选择一项',
          canCancel: false,
          skillId: 'lin_benghuai',
          skillName: '崩坏',
          options: [
            { id: 'lose_max', label: '减 1 点体力上限', desc: '降低体力上限（保留当前体力，不超过新上限）' },
            { id: 'lose_hp', label: '失去 1 点体力', desc: '直接失去 1 点体力' },
          ],
          resolve: (res) => {
            if (res.optionId === 'lose_hp') {
              engine.addLog('skill', `${player.name}触发【崩坏】，选择失去 1 点体力。`);
              engine.loseHp(player.seatIndex, 1, next);
            } else {
              player.maxHp = Math.max(1, player.maxHp - 1);
              player.hp = Math.min(player.hp, player.maxHp);
              engine.addLog('skill', `${player.name}触发【崩坏】，减 1 点体力上限（当前 ${player.hp}/${player.maxHp}）。`);
              next();
            }
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'lin_baonue',
      name: '暴虐',
      category: 'lord',
      desc: '主公技，其他群势力角色造成伤害后，其可令你进行判定：若结果为黑桃，你回复 1 点体力。',
    },
    hooks: {
      onGlobalDamageDealt(engine, owner, event, next) {
        if (
          !owner.alive ||
          owner.hp >= owner.maxHp ||
          event.sourceSeat === null ||
          event.sourceSeat === owner.seatIndex
        ) {
          next();
          return;
        }
        const source = engine.getPlayer(event.sourceSeat);
        if ((source.factionOverride ?? source.hero.faction) !== 'qun') {
          next();
          return;
        }
        engine.addLog('skill', `${source.name}造成伤害触发主公技【暴虐】，${owner.name}进行判定！`);
        engine.runJudge(owner.seatIndex, '暴虐', (res) => {
          if (res.suit === 'spade' && owner.alive) {
            engine.heal(owner.seatIndex, 1);
            engine.addLog('heal', `【暴虐】判定为黑桃，${owner.name}回复了 1 点体力！`);
          }
          next();
        });
      },
    },
  },

  // ======================== 张角：雷击、鬼道、黄天 ========================
  {
    meta: {
      id: 'feng_leiji',
      name: '雷击',
      category: 'normal',
      desc: '每当你打出一张【闪】后，你可以令一名其他角色进行判定：若结果为黑桃，你对其造成 2 点雷电伤害。',
    },
    hooks: {
      onAfterDodgePlayed(engine, player, next) {
        const others = engine.getOtherAliveSeats(player.seatIndex);
        if (!player.alive || others.length === 0) {
          next();
          return;
        }
        const enemies = others.filter((s) => !engine.mode.areAllies(player, engine.getPlayer(s)));
        const targetSeat = enemies[0] ?? others[0];
        const target = engine.getPlayer(targetSeat);
        engine.requestConfirmSkill(
          player.seatIndex,
          'feng_leiji',
          '雷击',
          `打出【闪】，是否对${target.name}发动【雷击】判定（黑桃造成 2 点雷电伤害）？`,
          (accepted) => {
            if (!accepted || !target.alive) {
              next();
              return;
            }
            engine.recordActionArrow(player.seatIndex, [targetSeat], '雷击', 'skill');
            engine.addLog('skill', `${player.name}对${target.name}发动【雷击】！`);
            engine.runJudge(targetSeat, '雷击', (result) => {
              if (result.suit === 'spade' && target.alive) {
                engine.addLog('damage', `【雷击】判定为黑桃，对${target.name}造成 2 点雷电伤害！`);
                engine.applyDamage(targetSeat, player.seatIndex, 2, [], 'thunder', undefined, next);
              } else {
                engine.addLog('judge', `【雷击】判定不为黑桃，未命中。`);
                next();
              }
            });
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'feng_guidao',
      name: '鬼道',
      category: 'normal',
      desc: '在一名角色的判定牌生效前，你可以打出一张黑色手牌替换之并获得原判定牌。',
    },
    hooks: {
      onModifyJudge(engine, owner, judgedSeat, judgeCard, onReplace, onSkip) {
        const blacks = owner.hand.filter((c) => engine.getEffectiveColor(c, owner) === 'black').map((c) => c.id);
        if (!owner.alive || blacks.length === 0) {
          onSkip();
          return;
        }
        const judgedPlayer = engine.getPlayer(judgedSeat);
        const judgeText = `${SUIT_SYMBOL[judgeCard.suit]}${formatRank(judgeCard.rank)}【${judgeCard.name}】`;
        engine.setPending({
          type: 'modify_judge',
          targetSeat: owner.seatIndex,
          prompt: `【鬼道】：${judgedPlayer.name} 的判定牌为 ${judgeText}，可打出一张黑色手牌替换并获得原判定牌`,
          canCancel: true,
          minCount: 1,
          maxCount: 1,
          validHandCardIds: blacks,
          skillId: 'feng_guidao',
          skillName: '鬼道',
          judgeCard,
          resolve: (payload) => {
            if (payload.cancel || !payload.handCardIds || payload.handCardIds.length !== 1) {
              onSkip();
              return;
            }
            const origId = judgeCard.id;
            onReplace(payload.handCardIds[0]);
            const reclaimed = engine.deck.claimCards([origId]);
            if (reclaimed.length > 0) {
              owner.hand.push(...reclaimed);
              engine.addLog('skill', `${owner.name}通过【鬼道】获得了原判定牌【${reclaimed[0].name}】。`);
            }
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'feng_huangtian',
      name: '黄天',
      category: 'lord',
      desc: '主公技，摸牌阶段若场上有其他群势力存活角色，你可以额外摸一张牌。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        const hasQunAlly = engine
          .getOtherAliveSeats(player.seatIndex)
          .some((s) => (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'qun');
        if (hasQunAlly) {
          drawCtx.count += 1;
          engine.addLog('skill', `${player.name}触发主公技【黄天】，额外摸 1 张牌！`);
        }
        next();
      },
    },
  },

  // ======================== 袁绍：乱击（万箭齐发）、血裔 ========================
  {
    meta: {
      id: 'huo_luanji',
      name: '乱击',
      category: 'normal',
      desc: '出牌阶段，你可以弃置两张相同花色的手牌，视为对所有其他角色使用一张【万箭齐发】（各须打出一张【闪】否则受 1 点伤害）。',
    },
    active: {
      getUsage(engine, player) {
        const suitCounts: Record<string, string[]> = {};
        for (const c of player.hand) {
          const s = engine.getEffectiveSuit(c, player);
          suitCounts[s] = suitCounts[s] ?? [];
          suitCounts[s].push(c.id);
        }
        const validIds = Object.values(suitCounts)
          .filter((ids) => ids.length >= 2)
          .flat();
        if (validIds.length < 2 || engine.getOtherAliveSeats(player.seatIndex).length === 0) {
          return null;
        }
        return {
          skillId: 'huo_luanji',
          skillName: '乱击',
          minCards: 2,
          maxCards: 2,
          allowEquip: false,
          validHandCardIds: validIds,
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '选择 2 张相同花色的手牌发动【乱击】（万箭齐发：所有其他角色须出【闪】否则伤 1 血）',
        };
      },
      execute(engine, player, payload, done) {
        if (payload.handCardIds.length !== 2) {
          done();
          return;
        }
        const c1 = player.hand.find((c) => c.id === payload.handCardIds[0]);
        const c2 = player.hand.find((c) => c.id === payload.handCardIds[1]);
        if (!c1 || !c2 || engine.getEffectiveSuit(c1, player) !== engine.getEffectiveSuit(c2, player)) {
          done();
          return;
        }
        const removed = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        engine.deck.putToResolving(removed);
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        engine.clearTableCards();
        engine.recordActionArrow(player.seatIndex, targets, '乱击·万箭齐发', 'trick');
        engine.addLog('skill', `${player.name}发动【乱击】，弃 2 张同花色牌放箭【万箭齐发】！`);

        const step = (idx: number) => {
          if (idx >= targets.length || engine.phase === 'game_over') {
            engine.deck.flushResolvingToDiscard(removed.map((c) => c.id));
            done();
            return;
          }
          const t = engine.getPlayer(targets[idx]);
          if (!t.alive) {
            step(idx + 1);
            return;
          }
          engine.askWuxie('nanman', '万箭齐发', t.seatIndex, (nullified) => {
            if (nullified) {
              step(idx + 1);
              return;
            }
            const validDodges = t.hand.filter((c) => c.key === 'dodge').map((c) => c.id);
            const convs = engine.getUsableConversions(t, 'ask_dodge');
            if (validDodges.length === 0 && convs.length === 0) {
              engine.requestBlindWait(
                `等待 ${t.name} 响应【闪】...`,
                () => engine.applyDamage(t.seatIndex, player.seatIndex, 1, removed, 'normal', undefined, () => step(idx + 1)),
                1200,
                t.seatIndex,
              );
              return;
            }
            engine.setPending({
              type: 'ask_dodge',
              targetSeat: t.seatIndex,
              prompt: `【乱击·万箭齐发】：请打出一张【闪】，或放弃承受 1 点伤害`,
              canCancel: true,
              minCount: 1,
              maxCount: 1,
              validHandCardIds: validDodges,
              convertSkills: convs,
              resolve: (res) => {
                const played = res.cancel ? null : engine.consumeResponseCard(t, res, 'dodge');
                if (played) {
                  engine.recordTableCard(t.seatIndex, played, '抵消万箭');
                  engine.deck.discard(played.sourceCards);
                  engine.runAfterDodgeHooks(t, () => step(idx + 1));
                } else {
                  engine.applyDamage(t.seatIndex, player.seatIndex, 1, removed, 'normal', undefined, () => step(idx + 1));
                }
              },
            });
          });
        };
        step(0);
      },
    },
  },
  {
    meta: {
      id: 'huo_xueyi',
      name: '血裔',
      category: 'lord',
      desc: '主公技，锁定技，场上每有一名其他群势力存活角色，你的手牌上限 +2。',
    },
    modifiers: {
      handLimit(engine, player, cur) {
        const qunCount = engine
          .getOtherAliveSeats(player.seatIndex)
          .filter((s) => (engine.getPlayer(s).factionOverride ?? engine.getPlayer(s).hero.faction) === 'qun')
          .length;
        return cur + qunCount * 2;
      },
    },
  },
];
