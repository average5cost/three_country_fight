import type { SkillDefinition } from '../types.js';

export const EXP_SHU1_SKILLS: SkillDefinition[] = [
  // ======================== 诸葛果：祈禳、羽化（锁定技） ========================
  {
    meta: {
      id: 'sp_qirang',
      name: '祈禳',
      category: 'normal',
      desc: '当装备牌移至你的装备区后，你可以从牌堆随机获得一张锦囊牌。',
    },
    hooks: {
      onEquipPlaced(engine, player) {
        const trick = engine.deck.drawRandomMatching(
          (c) => c.type === 'trick',
          () => engine.addLog('system', '牌堆已空，已将弃牌堆重新洗牌！'),
        );
        if (!trick) return;
        player.hand.push(trick);
        engine.addLog('skill', `${player.name}发动【祈禳】，从牌堆获得了 1 张锦囊牌！`);
      },
    },
  },
  {
    meta: {
      id: 'sp_yuhua',
      name: '羽化',
      category: 'compulsory',
      desc: '锁定技，你的非基本牌（锦囊牌与装备牌）不计入手牌上限，弃牌阶段不会被要求弃置。',
    },
  },

  // ======================== 李丰：屯储、输粮 ========================
  {
    meta: {
      id: 'sp_tunchu',
      name: '屯储',
      category: 'normal',
      desc: '摸牌阶段，若你没有「粮」，你可以多摸 2 张牌并将 1 张手牌置于武将牌上称为「粮」；若你有「粮」，你不能使用【杀】。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        if ((player.zones['liang']?.length ?? 0) > 0 || drawCtx.count <= 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'sp_tunchu',
          '屯储',
          '摸牌阶段，是否发动【屯储】多摸 2 张牌，并将 1 张手牌置为「粮」（有「粮」期间不能使用【杀】）？',
          (accepted) => {
            if (!accepted) {
              next();
              return;
            }
            const total = drawCtx.count + 2;
            drawCtx.count = 0;
            const drawn = engine.drawCards(player.seatIndex, total);
            engine.addLog('skill', `${player.name}发动【屯储】，摸了 ${drawn.length} 张牌！`);
            if (player.hand.length === 0) {
              next();
              return;
            }
            engine.setPending({
              type: 'discard_cards',
              targetSeat: player.seatIndex,
              prompt: '【屯储】：请选择 1~2 张手牌置于武将牌上作为「粮」',
              canCancel: false,
              minCount: 1,
              maxCount: Math.min(2, player.hand.length),
              validHandCardIds: player.hand.map((c) => c.id),
              resolve: (res) => {
                const ids = res.handCardIds?.length ? res.handCardIds : [player.hand[0].id];
                const moved = engine.removeHandCards(player.seatIndex, ids);
                player.zones['liang'] = [...(player.zones['liang'] ?? []), ...moved];
                player.marks['liang'] = player.zones['liang'].length;
                engine.addLog('skill', `${player.name}将 ${moved.length} 张牌置为「粮」（当前 ${player.marks['liang']} 粮）。`);
                next();
              },
            });
          },
        );
      },
    },
  },
  {
    meta: {
      id: 'sp_shuliang',
      name: '输粮',
      category: 'normal',
      desc: '一名角色的结束阶段，若其手牌数小于其体力值，你可以移去一张「粮」令其摸两张牌。',
    },
    hooks: {
      onGlobalEndPhase(engine, owner, actor, next) {
        const liang = owner.zones['liang'] ?? [];
        if (liang.length === 0 || !actor.alive || actor.hand.length >= actor.hp) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          owner.seatIndex,
          'sp_shuliang',
          '输粮',
          `${actor.name}结束阶段手牌不足体力值（${actor.hand.length}/${actor.hp}），是否移去 1 枚「粮」令其摸 2 张牌？`,
          (accepted) => {
            if (accepted && (owner.zones['liang']?.length ?? 0) > 0) {
              const card = owner.zones['liang'].pop()!;
              owner.marks['liang'] = owner.zones['liang'].length;
              engine.deck.discard([card]);
              engine.recordActionArrow(owner.seatIndex, [actor.seatIndex], '输粮', 'skill');
              engine.drawCards(actor.seatIndex, 2);
              engine.addLog('skill', `${owner.name}发动【输粮】移去 1 枚「粮」，令${actor.name}摸了 2 张牌！`);
            }
            next();
          },
        );
      },
    },
  },
];
