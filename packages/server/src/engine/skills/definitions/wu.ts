import { formatRank, SUIT_NAME, SUIT_SYMBOL, type EquipSlot, type Suit } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

const ALL_SUITS: Suit[] = ['spade', 'heart', 'club', 'diamond'];

function getPlayerEquipSlots(equip: {
  weapon: unknown;
  armor: unknown;
  horsePlus: unknown;
  horseMinus: unknown;
}): EquipSlot[] {
  const slots: EquipSlot[] = [];
  if (equip.weapon) slots.push('weapon');
  if (equip.armor) slots.push('armor');
  if (equip.horsePlus) slots.push('horsePlus');
  if (equip.horseMinus) slots.push('horseMinus');
  return slots;
}

export const WU_SKILLS: SkillDefinition[] = [
  // ======================== 标孙权：制衡 ========================
  {
    meta: {
      id: 'std_zhiheng',
      name: '制衡',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置任意张牌（手牌或装备），然后摸等量的牌。',
    },
    active: {
      getUsage(_engine, player) {
        if (player.turnFlags.usedSkills['std_zhiheng']) return null;
        const equipSlots = getPlayerEquipSlots(player.equip);
        const total = player.hand.length + equipSlots.length;
        if (total === 0) return null;
        return {
          skillId: 'std_zhiheng',
          skillName: '制衡',
          minCards: 1,
          maxCards: total,
          allowEquip: true,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: equipSlots,
          needsTarget: false,
          validTargetSeats: [],
          hint: '选择至少 1 张手牌或装备弃置，并摸等量牌（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        const count = payload.handCardIds.length + payload.equipSlots.length;
        if (count <= 0 || player.turnFlags.usedSkills['std_zhiheng']) {
          done();
          return;
        }
        player.turnFlags.usedSkills['std_zhiheng'] = true;
        const discarded = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        for (const slot of payload.equipSlots) {
          const eq = engine.removeEquipCard(player.seatIndex, slot);
          if (eq) discarded.push(eq);
        }
        engine.deck.discard(discarded);
        engine.drawCards(player.seatIndex, discarded.length);
        engine.addLog('skill', `${player.name}发动【制衡】，弃置 ${discarded.length} 张牌并摸了 ${discarded.length} 张牌。`);
        done();
      },
    },
  },

  // ======================== 界孙权：制衡 ========================
  {
    meta: {
      id: 'jx_zhiheng',
      name: '制衡',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置任意张牌并摸等量的牌；若你以此法弃置了所有手牌，你多摸一张牌。',
    },
    active: {
      getUsage(_engine, player) {
        if (player.turnFlags.usedSkills['jx_zhiheng']) return null;
        const equipSlots = getPlayerEquipSlots(player.equip);
        const total = player.hand.length + equipSlots.length;
        if (total === 0) return null;
        return {
          skillId: 'jx_zhiheng',
          skillName: '制衡',
          minCards: 1,
          maxCards: total,
          allowEquip: true,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: equipSlots,
          needsTarget: false,
          validTargetSeats: [],
          hint: '弃置任意张牌摸等量牌；若弃光所有手牌则额外多摸 1 张！',
        };
      },
      execute(engine, player, payload, done) {
        const count = payload.handCardIds.length + payload.equipSlots.length;
        if (count <= 0 || player.turnFlags.usedSkills['jx_zhiheng']) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_zhiheng'] = true;
        const hadHandCards = player.hand.length > 0;
        const discardedAllHand =
          hadHandCards && payload.handCardIds.length === player.hand.length;

        const discarded = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        for (const slot of payload.equipSlots) {
          const eq = engine.removeEquipCard(player.seatIndex, slot);
          if (eq) discarded.push(eq);
        }
        engine.deck.discard(discarded);
        const drawCount = discarded.length + (discardedAllHand ? 1 : 0);
        engine.drawCards(player.seatIndex, drawCount);
        engine.addLog(
          'skill',
          `${player.name}发动界【制衡】，弃置 ${discarded.length} 张牌，摸了 ${drawCount} 张牌${discardedAllHand ? '（弃光手牌额外 +1！）' : ''}。`,
        );
        done();
      },
    },
  },

  // ======================== 标甘宁：奇袭 ========================
  {
    meta: {
      id: 'std_qixi',
      name: '奇袭',
      category: 'normal',
      desc: '你可以将一张黑色牌（手牌或黑色装备）当【过河拆桥】使用。',
    },
    conversions: [
      {
        asCardKey: 'guohe',
        contexts: ['play'],
        allowEquip: true,
        cardFilter: (engine, player, card) => engine.getEffectiveColor(card, player) === 'black',
        hint: '选择一张黑色牌当【过河拆桥】使用',
      },
    ],
  },

  // ======================== 标吕蒙：克己 ========================
  {
    meta: {
      id: 'std_keji',
      name: '克己',
      category: 'normal',
      desc: '若你于出牌阶段未使用或打出过【杀】，你可以跳过弃牌阶段。',
    },
    hooks: {
      onBeforeDiscardPhase(engine, player, next) {
        if (player.turnFlags.usedOrPlayedStrike) {
          next();
          return;
        }
        const limit = engine.getHandLimit(player);
        if (player.hand.length <= limit) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'std_keji',
          '克己',
          '本回合未使用或打出过【杀】，是否发动【克己】跳过弃牌阶段？',
          (accepted) => {
            if (accepted) {
              player.turnFlags.skipDiscardPhase = true;
              engine.addLog('skill', `${player.name}发动【克己】，跳过弃牌阶段！`);
            }
            next();
          },
        );
      },
    },
  },

  // ======================== 标黄盖：苦肉 ========================
  {
    meta: {
      id: 'std_kurou',
      name: '苦肉',
      category: 'normal',
      desc: '出牌阶段，你可以失去1点体力，然后摸两张牌。',
    },
    active: {
      getUsage(_engine, player) {
        if (!player.alive || player.hp <= 0) return null;
        return {
          skillId: 'std_kurou',
          skillName: '苦肉',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '失去 1 点体力，然后摸 2 张牌（可多次发动）',
        };
      },
      execute(engine, player, _payload, done) {
        engine.addLog('skill', `${player.name}发动【苦肉】，失去 1 点体力！`);
        engine.loseHp(player.seatIndex, 1, () => {
          if (player.alive) {
            engine.drawCards(player.seatIndex, 2);
            engine.addLog('skill', `${player.name}通过【苦肉】摸了 2 张牌。`);
          }
          done();
        });
      },
    },
  },

  // ======================== 界黄盖：苦肉、诈降 ========================
  {
    meta: {
      id: 'jx_kurou',
      name: '苦肉',
      category: 'normal',
      desc: '出牌阶段限一次，你可以弃置一张牌，然后失去1点体力。',
    },
    active: {
      getUsage(_engine, player) {
        if (player.turnFlags.usedSkills['jx_kurou']) return null;
        const equipSlots = getPlayerEquipSlots(player.equip);
        if (player.hand.length + equipSlots.length === 0) return null;
        return {
          skillId: 'jx_kurou',
          skillName: '苦肉',
          minCards: 1,
          maxCards: 1,
          allowEquip: true,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: equipSlots,
          needsTarget: false,
          validTargetSeats: [],
          hint: '弃置 1 张牌并失去 1 点体力（将联动触发【诈降】摸 3 张牌且红杀不可闪！）',
        };
      },
      execute(engine, player, payload, done) {
        if (player.turnFlags.usedSkills['jx_kurou']) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_kurou'] = true;
        const discarded = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        for (const slot of payload.equipSlots) {
          const eq = engine.removeEquipCard(player.seatIndex, slot);
          if (eq) discarded.push(eq);
        }
        engine.deck.discard(discarded);
        engine.addLog('skill', `${player.name}发动界【苦肉】，弃置 1 张牌并失去 1 点体力！`);
        engine.loseHp(player.seatIndex, 1, done);
      },
    },
  },
  {
    meta: {
      id: 'jx_zhaxiang',
      name: '诈降',
      category: 'compulsory',
      desc: '锁定技，当你失去1点体力后，你摸三张牌；若此时在你的出牌阶段内，直到回合结束，你使用红色【杀】无距离限制且不可被【闪】响应，出杀次数上限+1。',
    },
    modifiers: {
      ignoreStrikeDistance(_engine, player, cardUse) {
        return player.turnFlags.zhaxiangActive && cardUse.effectiveColor === 'red';
      },
    },
    hooks: {
      onAfterLoseHp(engine, player, amount, next) {
        if (!player.alive) {
          next();
          return;
        }
        const drawCount = amount * 3;
        engine.drawCards(player.seatIndex, drawCount);
        const inPlayPhase = engine.currentSeat === player.seatIndex && engine.phase === 'play';
        if (inPlayPhase) {
          player.turnFlags.zhaxiangActive = true;
          player.turnFlags.extraStrikeLimit += amount;
          engine.addLog(
            'skill',
            `${player.name}触发【诈降】，摸 ${drawCount} 张牌！本回合红【杀】不可闪避且出杀上限 +${amount}！`,
          );
        } else {
          engine.addLog('skill', `${player.name}触发【诈降】，摸 ${drawCount} 张牌！`);
        }
        next();
      },
    },
  },

  // ======================== 标周瑜：英姿、反间 ========================
  {
    meta: {
      id: 'std_yingzi',
      name: '英姿',
      category: 'normal',
      desc: '摸牌阶段，你可以多摸一张牌。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        drawCtx.count += 1;
        engine.addLog('skill', `${player.name}触发【英姿】，本回合多摸 1 张牌。`);
        next();
      },
    },
  },
  {
    meta: {
      id: 'std_fanjian',
      name: '反间',
      category: 'normal',
      desc: '出牌阶段限一次，你可以令一名其他角色选择一种花色，然后获得你的一张手牌并展示之；若此牌花色与其所选不同，你对其造成1点伤害。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['std_fanjian'] || player.hand.length === 0) return null;
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        if (targets.length === 0) return null;
        return {
          skillId: 'std_fanjian',
          skillName: '反间',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '令对手猜一种花色并随机抽走你 1 张手牌，猜错则受到 1 点伤害（每回合限一次）',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || player.hand.length === 0) {
          done();
          return;
        }
        player.turnFlags.usedSkills['std_fanjian'] = true;
        const target = engine.getPlayer(targetSeat);
        engine.recordActionArrow(player.seatIndex, [target.seatIndex], '反间', 'skill');
        engine.addLog('skill', `${player.name}对${target.name}发动【反间】！`);
        engine.setPending({
          type: 'choose_suit',
          targetSeat: target.seatIndex,
          prompt: `【反间】：请选择一种花色（随后将抽取 ${player.name} 一张手牌）`,
          canCancel: false,
          suits: ALL_SUITS,
          skillId: 'std_fanjian',
          skillName: '反间',
          resolve: (res) => {
            const chosenSuit: Suit = res.suit ?? 'spade';
            if (player.hand.length === 0) {
              done();
              return;
            }
            const pickIdx = Math.floor(engine.random() * player.hand.length);
            const pickedCard = player.hand[pickIdx];
            engine.removeHandCards(player.seatIndex, [pickedCard.id]);
            target.hand.push(pickedCard);
            const cardText = `${SUIT_SYMBOL[pickedCard.suit]}${formatRank(pickedCard.rank)}【${pickedCard.name}】`;
            if (engine.getEffectiveSuit(pickedCard, target) !== chosenSuit) {
              engine.addLog(
                'skill',
                `${target.name}选了${SUIT_NAME[chosenSuit]}，抽到${cardText}（猜错！），受到 1 点伤害！`,
              );
              engine.applyDamage(target.seatIndex, player.seatIndex, 1, [], 'normal', undefined, done);
            } else {
              engine.addLog(
                'skill',
                `${target.name}选了${SUIT_NAME[chosenSuit]}，抽到${cardText}（猜中！），免受伤害。`,
              );
              done();
            }
          },
        });
      },
    },
  },

  // ======================== 界周瑜：英姿、反间 ========================
  {
    meta: {
      id: 'jx_yingzi',
      name: '英姿',
      category: 'compulsory',
      desc: '锁定技，摸牌阶段，你多摸一张牌；你的手牌上限等于你的体力上限。',
    },
    modifiers: {
      handLimit(_engine, player) {
        return player.maxHp;
      },
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        drawCtx.count += 1;
        engine.addLog('skill', `${player.name}触发界【英姿】，多摸 1 张牌（手牌上限等于体力上限 ${player.maxHp}）。`);
        next();
      },
    },
  },
  {
    meta: {
      id: 'jx_fanjian',
      name: '反间',
      category: 'normal',
      desc: '出牌阶段限一次，你可以展示一张手牌并交给一名其他角色，其选择一项：1.弃置此花色的所有手牌；2.失去1点体力。',
    },
    active: {
      getUsage(engine, player) {
        if (player.turnFlags.usedSkills['jx_fanjian'] || player.hand.length === 0) return null;
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        if (targets.length === 0) return null;
        return {
          skillId: 'jx_fanjian',
          skillName: '反间',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: '选择 1 张手牌交给对手，令其选择弃置该花色全部手牌或失去 1 点体力',
        };
      },
      execute(engine, player, payload, done) {
        const targets = engine.getOtherAliveSeats(player.seatIndex);
        const targetSeat = payload.targetSeat ?? targets[0];
        if (targetSeat === undefined || payload.handCardIds.length !== 1) {
          done();
          return;
        }
        const [givenCard] = engine.removeHandCards(player.seatIndex, payload.handCardIds);
        if (!givenCard) {
          done();
          return;
        }
        player.turnFlags.usedSkills['jx_fanjian'] = true;
        const target = engine.getPlayer(targetSeat);
        engine.recordActionArrow(player.seatIndex, [target.seatIndex], '反间', 'skill');
        target.hand.push(givenCard);
        const givenSuit = givenCard.suit;
        const suitName = SUIT_NAME[givenSuit];
        const cardText = `${SUIT_SYMBOL[givenSuit]}${formatRank(givenCard.rank)}【${givenCard.name}】`;
        engine.addLog('skill', `${player.name}发动界【反间】，将${cardText}交给${target.name}！`);

        engine.setPending({
          type: 'choose_option',
          targetSeat: target.seatIndex,
          prompt: `界【反间】：收到 ${cardText}，请选择一项`,
          canCancel: false,
          skillId: 'jx_fanjian',
          skillName: '反间',
          options: [
            {
              id: 'discard_suit',
              label: `弃置所有${suitName}手牌`,
              desc: `展示手牌并弃置全部${suitName}（${SUIT_SYMBOL[givenSuit]}）手牌`,
            },
            {
              id: 'lose_hp',
              label: '失去 1 点体力',
              desc: '保留全部手牌，改为失去 1 点体力',
            },
          ],
          resolve: (res) => {
            if (res.optionId === 'lose_hp') {
              engine.addLog('skill', `${target.name}选择保留手牌并失去 1 点体力。`);
              engine.loseHp(target.seatIndex, 1, done);
              return;
            }
            const toDiscardIds = target.hand
              .filter((c) => engine.getEffectiveSuit(c, target) === givenSuit)
              .map((c) => c.id);
            const removed = engine.removeHandCards(target.seatIndex, toDiscardIds);
            engine.deck.discard(removed);
            engine.addLog(
              'skill',
              `${target.name}选择弃置所有${suitName}手牌，共弃置 ${removed.length} 张。`,
            );
            done();
          },
        });
      },
    },
  },

  // ======================== 标陆逊：谦逊、连营 ========================
  {
    meta: {
      id: 'std_qianxun',
      name: '谦逊',
      category: 'compulsory',
      desc: '锁定技，你不能成为【顺手牵羊】和【乐不思蜀】的目标。',
    },
    modifiers: {
      canBeTargetedByCard(_engine, _target, cardKey) {
        return cardKey !== 'shunshou' && cardKey !== 'lebusishu';
      },
    },
  },
  {
    meta: {
      id: 'std_lianying',
      name: '连营',
      category: 'normal',
      desc: '当你失去最后的手牌后，你可以摸一张牌。',
    },
    hooks: {
      onHandEmpty(engine, player) {
        if (!player.alive) return;
        engine.drawCards(player.seatIndex, 1);
        engine.addLog('skill', `${player.name}失去最后一张手牌，触发【连营】摸了 1 张牌！`);
      },
    },
  },

  // ======================== 标孙尚香：枭姬 ========================
  {
    meta: {
      id: 'std_xiaoji',
      name: '枭姬',
      category: 'normal',
      desc: '当你失去装备区里的一张牌后，你可以摸两张牌。',
    },
    hooks: {
      onEquipLost(engine, player, card) {
        if (!player.alive) return;
        engine.drawCards(player.seatIndex, 2);
        engine.addLog('skill', `${player.name}失去装备【${card.name}】，触发【枭姬】摸了 2 张牌！`);
      },
    },
  },
];
