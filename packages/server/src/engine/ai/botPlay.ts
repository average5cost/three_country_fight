import type { Card, ClientAction, LegalPlayView } from '@sgs/shared';
import type { GameEngine } from '../core/gameEngine.js';
import { cardKeepScore, sortHandByLowestValue } from './botResponse.js';
import { pickHostileTarget } from './targetSelector.js';

function pickFirstPlayable(
  hand: Card[],
  legal: LegalPlayView,
  predicate: (card: Card) => boolean,
): Card | undefined {
  return hand.find((c) => legal.playableHandCardIds.includes(c.id) && predicate(c));
}

export function decideBotPlay(
  engine: GameEngine,
  seatIndex: number,
  legal: LegalPlayView,
): ClientAction {
  const player = engine.getPlayer(seatIndex);
  const hand = player.hand;

  // 1. 优先回血：桃 / 华佗青囊
  const peach = pickFirstPlayable(hand, legal, (c) => c.key === 'peach');
  if (peach) return { type: 'PLAY_CARD', cardId: peach.id };

  const qingnang = legal.usableActiveSkills.find((s) => s.skillId === 'std_qingnang');
  if (qingnang) {
    const healTarget = qingnang.validTargetSeats.find((s) =>
      engine.mode.areAllies(player, engine.getPlayer(s)),
    );
    const drop = sortHandByLowestValue(hand)[0];
    if (healTarget !== undefined && drop) {
      return {
        type: 'USE_ACTIVE_SKILL',
        skillId: 'std_qingnang',
        handCardIds: [drop.id],
        equipSlots: [],
        targetSeat: healTarget,
      };
    }
  }

  // 2. 牌差与收益：无中生有 -> 顺手 -> 过河 -> 装备 -> 南蛮
  const wuzhong = pickFirstPlayable(hand, legal, (c) => c.key === 'wuzhong');
  if (wuzhong) return { type: 'PLAY_CARD', cardId: wuzhong.id };

  const hasNonJudgeCards = (seat?: number) => {
    if (seat === undefined) return false;
    const t = engine.getPlayer(seat);
    return (
      t.hand.length > 0 ||
      Boolean(t.equip.weapon || t.equip.armor || t.equip.horsePlus || t.equip.horseMinus)
    );
  };

  const shunshou = pickFirstPlayable(hand, legal, (c) => c.key === 'shunshou');
  if (shunshou) {
    const tSeat = pickHostileTarget(engine, seatIndex, legal.cardValidTargets[shunshou.id] ?? []);
    if (tSeat !== undefined && hasNonJudgeCards(tSeat)) {
      return { type: 'PLAY_CARD', cardId: shunshou.id, targetSeat: tSeat };
    }
  }

  const guohe = pickFirstPlayable(hand, legal, (c) => c.key === 'guohe');
  if (guohe) {
    const tSeat = pickHostileTarget(engine, seatIndex, legal.cardValidTargets[guohe.id] ?? []);
    if (tSeat !== undefined && hasNonJudgeCards(tSeat)) {
      return { type: 'PLAY_CARD', cardId: guohe.id, targetSeat: tSeat };
    }
  }

  // 延时锦囊：优先贴乐不思蜀与兵粮寸断，血量健康时挂闪电
  const lebu = pickFirstPlayable(hand, legal, (c) => c.key === 'lebusishu');
  if (lebu) {
    const tSeat = pickHostileTarget(engine, seatIndex, legal.cardValidTargets[lebu.id] ?? []);
    if (tSeat !== undefined) return { type: 'PLAY_CARD', cardId: lebu.id, targetSeat: tSeat };
  }

  const bingliang = pickFirstPlayable(hand, legal, (c) => c.key === 'bingliang');
  if (bingliang) {
    const tSeat = pickHostileTarget(engine, seatIndex, legal.cardValidTargets[bingliang.id] ?? []);
    if (tSeat !== undefined) return { type: 'PLAY_CARD', cardId: bingliang.id, targetSeat: tSeat };
  }

  const shandian = pickFirstPlayable(hand, legal, (c) => c.key === 'shandian');
  if (shandian && player.hp >= 3) {
    return { type: 'PLAY_CARD', cardId: shandian.id };
  }

  const equip = pickFirstPlayable(hand, legal, (c) => {
    if (c.type !== 'equip' || !c.slot) return false;
    if (player.activeSkills.some((s) => s.id === 'std_xiaoji')) return true;
    return !player.equip[c.slot];
  });
  if (equip) return { type: 'PLAY_CARD', cardId: equip.id };

  const nanman = pickFirstPlayable(hand, legal, (c) => c.key === 'nanman');
  const allyLowHp = engine
    .getOtherAliveSeats(seatIndex)
    .some((s) => {
      const t = engine.getPlayer(s);
      return engine.mode.areAllies(player, t) && t.hp <= 1;
    });
  if (nanman && !allyLowHp) return { type: 'PLAY_CARD', cardId: nanman.id };

  // 3. 主动技能：界苦肉 / 标苦肉 / 制衡 / 反间
  const jxKurou = legal.usableActiveSkills.find((s) => s.skillId === 'jx_kurou');
  if (jxKurou && player.hp >= 2 && hand.length > 0) {
    const drop = sortHandByLowestValue(hand)[0];
    return { type: 'USE_ACTIVE_SKILL', skillId: 'jx_kurou', handCardIds: [drop.id], equipSlots: [] };
  }

  const stdKurou = legal.usableActiveSkills.find((s) => s.skillId === 'std_kurou');
  if (stdKurou && player.hp >= 3 && hand.length < 5) {
    return { type: 'USE_ACTIVE_SKILL', skillId: 'std_kurou', handCardIds: [], equipSlots: [] };
  }

  const zhiheng = legal.usableActiveSkills.find(
    (s) => s.skillId === 'jx_zhiheng' || s.skillId === 'std_zhiheng',
  );
  if (zhiheng && hand.length > 0) {
    const lowCards = sortHandByLowestValue(hand).filter((c) => cardKeepScore(c) < 65);
    const chosen =
      zhiheng.skillId === 'jx_zhiheng' && hand.length <= 3 && !hand.some((c) => c.key === 'peach')
        ? hand.map((c) => c.id)
        : lowCards.map((c) => c.id);
    if (chosen.length > 0) {
      return { type: 'USE_ACTIVE_SKILL', skillId: zhiheng.skillId, handCardIds: chosen, equipSlots: [] };
    }
  }

  const fanjian = legal.usableActiveSkills.find(
    (s) => s.skillId === 'std_fanjian' || s.skillId === 'jx_fanjian',
  );
  if (fanjian) {
    const tSeat = pickHostileTarget(engine, seatIndex, fanjian.validTargetSeats);
    if (tSeat !== undefined) {
      const give = fanjian.minCards === 1 ? [sortHandByLowestValue(hand)[0].id] : [];
      return {
        type: 'USE_ACTIVE_SKILL',
        skillId: fanjian.skillId,
        handCardIds: give,
        equipSlots: [],
        targetSeat: tSeat,
      };
    }
  }

  const jiuchi = legal.usableActiveSkills.find((s) => s.skillId === 'lin_jiuchi');
  if (jiuchi && hand.some((c) => c.key === 'strike') && jiuchi.validHandCardIds.length > 0) {
    return {
      type: 'USE_ACTIVE_SKILL',
      skillId: 'lin_jiuchi',
      handCardIds: [jiuchi.validHandCardIds[0]],
      equipSlots: [],
    };
  }

  for (const sid of ['yin_chenglue', 'sp_qiangwu'] as const) {
    if (legal.usableActiveSkills.some((s) => s.skillId === sid)) {
      return { type: 'USE_ACTIVE_SKILL', skillId: sid, handCardIds: [], equipSlots: [] };
    }
  }

  for (const sid of ['jx_yijue', 'jx_gongxin', 'jx_chuli', 'jx_guose', 'std_lijian', 'jx_tiaoxin', 'shan_jixi'] as const) {
    const sk = legal.usableActiveSkills.find((s) => s.skillId === sid);
    if (!sk) continue;
    const tSeat = pickHostileTarget(engine, seatIndex, sk.validTargetSeats);
    if (tSeat === undefined) continue;
    const cards =
      sk.minCards > 0
        ? sortHandByLowestValue(hand.filter((c) => sk.validHandCardIds.includes(c.id)))
            .slice(0, sk.minCards)
            .map((c) => c.id)
        : [];
    if (cards.length === sk.minCards) {
      return {
        type: 'USE_ACTIVE_SKILL',
        skillId: sid,
        handCardIds: cards,
        equipSlots: [],
        targetSeat: tSeat,
      };
    }
  }

  const xiongluan = legal.usableActiveSkills.find((s) => s.skillId === 'lei_xiongluan');
  if (xiongluan && hand.filter((c) => c.key === 'strike' || c.key === 'duel').length >= 2) {
    const tSeat = pickHostileTarget(engine, seatIndex, xiongluan.validTargetSeats);
    if (tSeat !== undefined) {
      return { type: 'USE_ACTIVE_SKILL', skillId: 'lei_xiongluan', handCardIds: [], equipSlots: [], targetSeat: tSeat };
    }
  }

  const luanwu = legal.usableActiveSkills.find((s) => s.skillId === 'lin_luanwu');
  if (luanwu && engine.turnNumber >= 2) {
    return { type: 'USE_ACTIVE_SKILL', skillId: 'lin_luanwu', handCardIds: [], equipSlots: [] };
  }

  const guhuo = legal.usableActiveSkills.find((s) => s.skillId === 'feng_guhuo');
  if (guhuo && hand.length > 0) {
    const card = sortHandByLowestValue(hand)[0];
    return { type: 'USE_ACTIVE_SKILL', skillId: 'feng_guhuo', handCardIds: [card.id], equipSlots: [] };
  }

  const zhijian = legal.usableActiveSkills.find((s) => s.skillId === 'shan_zhijian');
  if (zhijian && zhijian.validHandCardIds.length > 0) {
    const ally = zhijian.validTargetSeats.find((s) => engine.mode.areAllies(player, engine.getPlayer(s)));
    if (ally !== undefined) {
      return {
        type: 'USE_ACTIVE_SKILL',
        skillId: 'shan_zhijian',
        handCardIds: [zhijian.validHandCardIds[0]],
        equipSlots: [],
        targetSeat: ally,
      };
    }
  }

  // 4. 进攻牌：决斗 / 杀 / 转化杀或拆
  const duel = pickFirstPlayable(hand, legal, (c) => c.key === 'duel');
  if (duel && hand.filter((c) => c.key === 'strike').length >= 1) {
    const tSeat = pickHostileTarget(engine, seatIndex, legal.cardValidTargets[duel.id] ?? []);
    if (tSeat !== undefined) return { type: 'PLAY_CARD', cardId: duel.id, targetSeat: tSeat };
  }

  const playableStrikes = hand.filter(
    (c) => c.key === 'strike' && legal.playableHandCardIds.includes(c.id),
  );
  if (playableStrikes.length > 0) {
    const targetSeat = pickHostileTarget(
      engine,
      seatIndex,
      legal.cardValidTargets[playableStrikes[0].id] ?? [],
    );
    if (targetSeat !== undefined) {
      const target = engine.getPlayer(targetSeat);
      const redFirst =
        target.equip.armor?.key === 'renwang_shield' &&
        player.equip.weapon?.key !== 'qinggang_sword';
      const chosen = redFirst
        ? playableStrikes.find((c) => c.color === 'red')
        : playableStrikes[0];
      if (chosen) return { type: 'PLAY_CARD', cardId: chosen.id, targetSeat };
    }
  }

  const conv = legal.usableConvertSkills.find((c) => c.validHandCardIds.length > 0);
  if (conv) {
    const tSeat = conv.needsTarget
      ? pickHostileTarget(engine, seatIndex, conv.validTargetSeats ?? [])
      : undefined;
    if (!conv.needsTarget || tSeat !== undefined) {
      const candidate = conv.validHandCardIds
        .map((id) => hand.find((c) => c.id === id))
        .filter((c): c is Card => c !== undefined && c.key !== 'peach')
        .sort((a, b) => cardKeepScore(a) - cardKeepScore(b))[0];
      if (candidate) {
        return {
          type: 'PLAY_CONVERTED_CARD',
          skillId: conv.skillId,
          asCardKey: conv.asCardKey,
          handCardIds: [candidate.id],
          equipSlots: [],
          targetSeat: tSeat,
        };
      }
    }
  }

  return { type: 'END_PLAY_PHASE' };
}
