import { formatRank, SUIT_SYMBOL, type CardUse } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';

export const EXP_DENGAI_SKILLS: SkillDefinition[] = [
  // ======================== 邓艾：屯田、凿险（觉醒技）、急袭（衍生技） ========================
  {
    meta: {
      id: 'shan_tuntian',
      name: '屯田',
      category: 'normal',
      desc: '当你于回合外失去牌后，你可以进行判定，将生效后的非红桃判定牌置于你的武将牌上称为「田」；你计算与其他角色的距离 -X（X 为「田」的数量）。',
    },
    modifiers: {
      distanceFrom(_engine, from) {
        return -(from.zones['tian']?.length ?? 0);
      },
    },
  },
  {
    meta: {
      id: 'shan_zaoxian',
      name: '凿险',
      category: 'awakening',
      desc: '觉醒技，准备阶段，若「田」的数量不少于 3，你减 1 点体力上限并永久获得【急袭】。',
    },
    hooks: {
      onPreparePhase(engine, player, next) {
        const tianCount = player.zones['tian']?.length ?? 0;
        if (player.usedLimitedSkills.has('shan_zaoxian') || tianCount < 3) {
          next();
          return;
        }
        player.usedLimitedSkills.add('shan_zaoxian');
        player.maxHp = Math.max(1, player.maxHp - 1);
        player.hp = Math.min(player.hp, player.maxHp);
        engine.acquireSkill(player.seatIndex, 'shan_jixi', 'acquired');
        engine.addLog(
          'skill',
          `${player.name}触发觉醒技【凿险】（田${tianCount}）！体力上限 -1，永久获得【急袭】！`,
        );
        next();
      },
    },
  },
  {
    meta: {
      id: 'shan_jixi',
      name: '急袭',
      category: 'normal',
      desc: '出牌阶段，你可以将一张「田」当【顺手牵羊】使用。',
    },
    active: {
      getUsage(engine, player) {
        const tian = player.zones['tian'] ?? [];
        if (tian.length === 0) return null;
        const handler = engine.cardRegistry.get('shunshou')!;
        const sample = tian[tian.length - 1];
        const preview: CardUse = {
          asCardKey: 'shunshou',
          asCardName: '顺手牵羊',
          sourceCards: [sample],
          effectiveSuit: sample.suit,
          effectiveColor: sample.color,
          nature: 'normal',
          skillId: 'shan_jixi',
          skillName: '急袭',
        };
        const targets = handler.getValidTargets(engine, player, preview);
        if (targets.length === 0) return null;
        return {
          skillId: 'shan_jixi',
          skillName: '急袭',
          minCards: 0,
          maxCards: 0,
          allowEquip: false,
          validHandCardIds: [],
          validEquipSlots: [],
          needsTarget: true,
          validTargetSeats: targets,
          hint: `选择一名距离 1 以内有牌的角色，移去 1 枚「田」（当前 ${tian.length} 枚）当【顺手牵羊】使用`,
        };
      },
      execute(engine, player, payload, done) {
        const tian = player.zones['tian'] ?? [];
        const handler = engine.cardRegistry.get('shunshou')!;
        if (tian.length === 0) { done(); return; }
        const seat = payload.targetSeat ?? handler.getValidTargets(engine, player)[0];
        if (seat === undefined) { done(); return; }
        const card = tian.pop()!;
        player.marks['tian'] = tian.length;
        engine.deck.putToResolving([card]);
        const cardUse: CardUse = {
          asCardKey: 'shunshou',
          asCardName: '顺手牵羊',
          sourceCards: [card],
          effectiveSuit: card.suit,
          effectiveColor: card.color,
          nature: 'normal',
          skillId: 'shan_jixi',
          skillName: '急袭',
        };
        engine.recordActionArrow(player.seatIndex, [seat], '急袭·顺手', 'trick');
        engine.recordTableCard(player.seatIndex, cardUse, `→ ${engine.getPlayer(seat).name}`);
        engine.addLog(
          'skill',
          `${player.name}发动【急袭】，将「田」${SUIT_SYMBOL[card.suit]}${formatRank(card.rank)}【${card.name}】当【顺手牵羊】对${engine.getPlayer(seat).name}使用！`,
        );
        handler.resolve(engine, player, cardUse, seat, () => {
          engine.deck.flushResolvingToDiscard([card.id]);
          done();
        });
      },
    },
  },
];
