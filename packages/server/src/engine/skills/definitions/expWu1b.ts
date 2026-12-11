import type { SkillDefinition } from '../types.js';

export const EXP_WU1B_SKILLS: SkillDefinition[] = [
  // ======================== 陆绩：怀橘（锁定技）、遗礼、整论 ========================
  {
    meta: {
      id: 'yin_huaiju',
      name: '怀橘',
      category: 'compulsory',
      desc: '锁定技，游戏开始时你获得 3 枚「橘」标记；有「橘」的角色受到伤害时防止之并移去 1 枚「橘」，摸牌阶段额外摸 1 张牌。',
    },
    hooks: {
      onGameStart(engine, player) {
        player.marks['ju'] = 3;
        engine.addLog('skill', `${player.name}触发锁定技【怀橘】，获得 3 枚「橘」标记！`);
      },
    },
  },
  {
    meta: {
      id: 'yin_yili',
      name: '遗礼',
      category: 'normal',
      desc: '出牌阶段开始时，你可以失去 1 点体力或移去 1 枚「橘」，令一名其他角色获得 1 枚「橘」标记。',
    },
    hooks: {
      onPlayPhaseStart(engine, player, next) {
        const others = engine.getOtherAliveSeats(player.seatIndex);
        if (others.length === 0) { next(); return; }
        const hasJu = (player.marks['ju'] ?? 0) > 0;
        const allies = others.filter((s) => engine.mode.areAllies(player, engine.getPlayer(s)));
        const choices = allies.length > 0 ? allies : others;
        const options = [
          ...(hasJu
            ? choices.map((s) => ({
                id: `ju_${s}`,
                label: `移去 1 枚「橘」交给 ${engine.getPlayer(s).name}`,
              }))
            : []),
          ...(player.hp > 1
            ? choices.slice(0, 2).map((s) => ({
                id: `hp_${s}`,
                label: `失去 1 点体力赐予 ${engine.getPlayer(s).name} 1 枚「橘」`,
              }))
            : []),
          { id: 'skip', label: '不发动' },
        ];
        if (options.length <= 1) { next(); return; }
        engine.setPending({
          type: 'choose_option',
          targetSeat: player.seatIndex,
          prompt: `出牌阶段开始，是否发动【遗礼】（当前拥有 ${player.marks['ju'] ?? 0} 枚「橘」）？`,
          canCancel: false,
          skillId: 'yin_yili',
          skillName: '遗礼',
          options,
          resolve: (res) => {
            if (!res.optionId || res.optionId === 'skip') { next(); return; }
            const [cost, seatStr] = res.optionId.split('_');
            const target = engine.getPlayer(Number(seatStr));
            if (!target?.alive) { next(); return; }
            const giveJu = () => {
              target.marks['ju'] = (target.marks['ju'] ?? 0) + 1;
              engine.recordActionArrow(player.seatIndex, [target.seatIndex], '遗礼', 'skill');
              engine.addLog('skill', `${player.name}发动【遗礼】，令${target.name}获得 1 枚「橘」（当前 ${target.marks['ju']}）！`);
              next();
            };
            if (cost === 'ju' && (player.marks['ju'] ?? 0) > 0) {
              player.marks['ju'] -= 1;
              giveJu();
            } else {
              engine.loseHp(player.seatIndex, 1, () => {
                if (engine.phase !== 'game_over') giveJu();
                else next();
              });
            }
          },
        });
      },
    },
  },
  {
    meta: {
      id: 'yin_zhenglun',
      name: '整论',
      category: 'normal',
      desc: '摸牌阶段，若你没有「橘」标记，你可以跳过摸牌阶段，改为获得 1 枚「橘」。',
    },
    hooks: {
      onDrawPhase(engine, player, drawCtx, next) {
        if ((player.marks['ju'] ?? 0) > 0 || drawCtx.count <= 0) {
          next();
          return;
        }
        engine.requestConfirmSkill(
          player.seatIndex,
          'yin_zhenglun',
          '整论',
          '你当前没有「橘」标记，是否发动【整论】跳过摸牌阶段并获得 1 枚「橘」？',
          (accepted) => {
            if (accepted) {
              drawCtx.count = 0;
              player.marks['ju'] = 1;
              engine.addLog('skill', `${player.name}发动【整论】，跳过摸牌并获得了 1 枚「橘」标记！`);
            }
            next();
          },
        );
      },
    },
  },
];
