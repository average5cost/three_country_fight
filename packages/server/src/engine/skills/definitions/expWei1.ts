import type { GameEngine } from '../../core/gameEngine.js';
import type { PlayerState } from '../../core/types.js';
import type { SkillDefinition } from '../types.js';

function syncHandCountForZhengu(engine: GameEngine, haozhao: PlayerState, target: PlayerState): void {
  if (!target.alive || !haozhao.alive) return;
  const desired = Math.min(5, haozhao.hand.length);
  if (target.hand.length < desired) {
    const need = desired - target.hand.length;
    engine.drawCards(target.seatIndex, need);
    engine.addLog('skill', `${haozhao.name}【镇骨】生效，${target.name}将手牌补至 ${target.hand.length} 张！`);
  } else if (target.hand.length > haozhao.hand.length) {
    const dropCount = target.hand.length - haozhao.hand.length;
    const dropped = engine.removeHandCards(
      target.seatIndex,
      target.hand.slice(0, dropCount).map((c) => c.id),
    );
    engine.discardCardsWithNotify(target.seatIndex, dropped);
    engine.addLog('skill', `${haozhao.name}【镇骨】生效，${target.name}弃置了 ${dropped.length} 张手牌与${haozhao.name}对齐！`);
  }
}

export const EXP_WEI1_SKILLS: SkillDefinition[] = [
  // ======================== 张春华：绝情（锁定技）、伤逝 ========================
  {
    meta: {
      id: 'yj_jueqing',
      name: '绝情',
      category: 'compulsory',
      desc: '锁定技，你即将造成的伤害均视为失去体力（不触发遗计/奸雄/刚烈等受伤技，击杀反贼无摸牌奖惩）。',
    },
  },
  {
    meta: {
      id: 'yj_shangshi',
      name: '伤逝',
      category: 'normal',
      desc: '当你的手牌数小于你已损失的体力值时，你将手牌摸至已损失体力值张。',
    },
  },

  // ======================== 郝昭：镇骨 ========================
  {
    meta: {
      id: 'lei_zhengu',
      name: '镇骨',
      category: 'normal',
      desc: '结束阶段，你可指定一名其他角色：你的回合结束与该角色下个回合结束时，其将手牌摸至或弃至与你相同（至多摸至 5 张）。',
    },
    hooks: {
      onEndPhase(engine, player, next) {
        const others = engine.getOtherAliveSeats(player.seatIndex);
        if (others.length === 0) {
          next();
          return;
        }
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: `结束阶段，是否对一名其他角色发动【镇骨】（使其手牌对齐你的 ${player.hand.length} 张）？`,
          canCancel: false,
          skillId: 'lei_zhengu',
          skillName: '镇骨',
          options: [
            ...others.map((s) => {
              const t = engine.getPlayer(s);
              return { id: String(s), label: `对 ${t.name} 发动（手牌 ${t.hand.length} 张）` };
            }),
            { id: 'skip', label: '不发动' },
          ],
          resolve: (res) => {
            if (res.optionId && res.optionId !== 'skip') {
              const seat = Number(res.optionId);
              const target = engine.getPlayer(seat);
              if (target?.alive) {
                engine.recordActionArrow(player.seatIndex, [seat], '镇骨', 'skill');
                target.zhenguBySeat = player.seatIndex;
                syncHandCountForZhengu(engine, player, target);
              }
            }
            next();
          },
        });
      },
      onGlobalEndPhase(engine, owner, actor, next) {
        if (actor.seatIndex !== owner.seatIndex && actor.zhenguBySeat === owner.seatIndex) {
          actor.zhenguBySeat = undefined;
          syncHandCountForZhengu(engine, owner, actor);
        }
        next();
      },
    },
  },
];
