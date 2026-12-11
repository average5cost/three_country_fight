import type { CardKey, CardUse } from '@sgs/shared';
import type { SkillDefinition } from '../types.js';
import { canUseGuhuoNow, resolveGuhuoQuestioning } from './guhuoHelper.js';

const GUHUO_PLAY_KEYS: CardKey[] = ['wuzhong', 'peach', 'strike', 'shunshou', 'guohe', 'duel', 'nanman'];

export const EXP_YUJI_SKILLS: SkillDefinition[] = [
  // ======================== 于吉：蛊惑、缠怨（衍生锁定技） ========================
  {
    meta: {
      id: 'feng_guhuo',
      name: '蛊惑',
      category: 'normal',
      desc: '每名角色的回合限一次，扣置 1 张手牌声明当任意基本牌或普通锦囊牌使用或打出；无【缠怨】的其他角色可质疑，假则作废并令质疑者摸 1 牌，真则令质疑者弃牌或失 1 血并获锁定技【缠怨】。',
    },
    conversions: [
      {
        asCardKey: 'dodge',
        contexts: ['ask_dodge'],
        canUseInContext: (engine, player) => canUseGuhuoNow(engine, player),
        cardFilter: () => true,
        hint: '扣置 1 张手牌发动【蛊惑】声明为【闪】（可被质疑）',
      },
      {
        asCardKey: 'peach',
        contexts: ['ask_peach'],
        canUseInContext: (engine, player) => canUseGuhuoNow(engine, player),
        cardFilter: () => true,
        hint: '扣置 1 张手牌发动【蛊惑】声明为【桃】（可被质疑）',
      },
    ],
    active: {
      getUsage(engine, player) {
        if (!canUseGuhuoNow(engine, player)) return null;
        return {
          skillId: 'feng_guhuo',
          skillName: '蛊惑',
          minCards: 1,
          maxCards: 1,
          allowEquip: false,
          validHandCardIds: player.hand.map((c) => c.id),
          validEquipSlots: [],
          needsTarget: false,
          validTargetSeats: [],
          hint: '每回合限一次：选择 1 张手牌扣置，声明当任意基本/普通锦囊牌使用',
        };
      },
      execute(engine, player, payload, done) {
        const hidden = player.hand.find((c) => c.id === payload.handCardIds[0]);
        if (!hidden || !canUseGuhuoNow(engine, player)) { done(); return; }
        const legalKeys = GUHUO_PLAY_KEYS.filter((k) => {
          const handler = engine.cardRegistry.get(k);
          const def = engine.getCardDef(k);
          const preview: CardUse = {
            asCardKey: k,
            asCardName: def.name,
            sourceCards: [hidden],
            effectiveSuit: hidden.suit,
            effectiveColor: hidden.color,
            nature: def.nature ?? 'normal',
          };
          return Boolean(handler?.canUse(engine, player, preview));
        });
        if (legalKeys.length === 0) { done(); return; }
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: '【蛊惑】：请选择你要向全场声明使用的牌名（真假自定）',
          canCancel: false,
          skillId: 'feng_guhuo_declare',
          skillName: '蛊惑',
          options: legalKeys.map((k) => ({
            id: k,
            label: `声明为【${engine.getCardDef(k).name}】${hidden.key === k ? '（真）' : '（假）'}`,
          })),
          resolve: (res) => {
            const declaredKey = (legalKeys.includes(res.optionId as CardKey) ? res.optionId : legalKeys[0]) as CardKey;
            const def = engine.getCardDef(declaredKey);
            const handler = engine.cardRegistry.get(declaredKey)!;
            const cardUse: CardUse = {
              asCardKey: declaredKey,
              asCardName: def.name,
              sourceCards: [hidden],
              effectiveSuit: hidden.suit,
              effectiveColor: hidden.color,
              nature: def.nature ?? 'normal',
              skillId: 'feng_guhuo',
              skillName: '蛊惑',
            };
            const runWithTarget = (targetSeat?: number) => {
              resolveGuhuoQuestioning(
                engine,
                player,
                hidden,
                declaredKey,
                def.name,
                (revealed) => {
                  if (declaredKey === 'strike') {
                    player.turnFlags.strikesUsed += 1;
                    player.turnFlags.usedOrPlayedStrike = true;
                  }
                  if (targetSeat !== undefined) {
                    engine.recordActionArrow(player.seatIndex, [targetSeat], `蛊惑·${def.name}`, 'trick');
                  }
                  engine.recordTableCard(
                    player.seatIndex,
                    revealed ? cardUse : { ...cardUse, sourceCards: [] },
                    revealed ? '蛊惑验真生效' : '扣置蛊惑生效',
                  );
                  handler.resolve(engine, player, cardUse, targetSeat, () => {
                    engine.deck.flushResolvingToDiscard([hidden.id]);
                    done();
                  });
                },
                done,
              );
            };
            if (!handler.needsTarget) { runWithTarget(undefined); return; }
            const tgts = handler.getValidTargets(engine, player, cardUse);
            if (tgts.length <= 1) { runWithTarget(tgts[0]); return; }
            engine.setPending({
              type: 'choose_option',
              targetSeat: player.seatIndex,
              prompt: `【蛊惑】：请选择【${def.name}】的目标`,
              canCancel: false,
              skillId: 'feng_guhuo_target',
              skillName: '蛊惑',
              options: tgts.map((s) => ({ id: String(s), label: engine.getPlayer(s).name })),
              resolve: (tRes) => runWithTarget(Number(tRes.optionId ?? tgts[0])),
            });
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'yuji_chanyuan',
      name: '缠怨',
      category: 'compulsory',
      desc: '锁定技，你不能质疑【蛊惑】；当你的体力值不大于 1 时，你的所有其他技能失效。',
    },
  },
];
