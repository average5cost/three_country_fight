import {
  getSuitColor,
  type Card,
  type CardKey,
  type CardSubType,
  type CardType,
  type DamageNature,
  type EquipSlot,
  type Rank,
  type Suit,
} from '@sgs/shared';

export interface CardDefinition {
  key: CardKey;
  name: string;
  type: CardType;
  subType: CardSubType;
  slot?: EquipSlot;
  attackRange?: number;
  nature?: DamageNature;
  shortDesc: string;
  desc: string;
}

export const CARD_DEFS: Record<CardKey, CardDefinition> = {
  strike: {
    key: 'strike',
    name: '杀',
    type: 'basic',
    subType: 'basic',
    nature: 'normal',
    shortDesc: '攻击目标造成 1 点伤害',
    desc: '出牌阶段对攻击范围内一名角色使用（默认每回合限 1 次）。目标须打出一张【闪】抵消，否则受到 1 点伤害。',
  },
  dodge: {
    key: 'dodge',
    name: '闪',
    type: 'basic',
    subType: 'basic',
    shortDesc: '抵消对手使用的【杀】',
    desc: '成为【杀】的目标时使用，抵消该【杀】的效果。',
  },
  peach: {
    key: 'peach',
    name: '桃',
    type: 'basic',
    subType: 'basic',
    shortDesc: '回复 1 点体力 / 濒死自救',
    desc: '出牌阶段体力未满时使用，回复 1 点体力；角色处于濒死状态时可使用，令其回复 1 点体力。',
  },
  wuzhong: {
    key: 'wuzhong',
    name: '无中生有',
    type: 'trick',
    subType: 'trick_normal',
    shortDesc: '摸两张牌',
    desc: '出牌阶段对自己使用，从牌堆摸两张牌。',
  },
  guohe: {
    key: 'guohe',
    name: '过河拆桥',
    type: 'trick',
    subType: 'trick_normal',
    shortDesc: '弃置目标区域内 1 张牌',
    desc: '出牌阶段对区域里有牌的其他角色使用，弃置其一张手牌或装备区里的牌。',
  },
  shunshou: {
    key: 'shunshou',
    name: '顺手牵羊',
    type: 'trick',
    subType: 'trick_normal',
    shortDesc: '获得距离 1 内目标 1 张牌',
    desc: '出牌阶段对距离为 1 且区域里有牌的其他角色使用，获得其一张手牌或装备区里的牌。',
  },
  duel: {
    key: 'duel',
    name: '决斗',
    type: 'trick',
    subType: 'trick_normal',
    shortDesc: '双方轮流出【杀】，先断者伤 1 血',
    desc: '出牌阶段对一名其他角色使用。由目标先开始，双方轮流打出一张【杀】，最先不出【杀】的一方受到另一方造成的 1 点伤害。',
  },
  nanman: {
    key: 'nanman',
    name: '南蛮入侵',
    type: 'trick',
    subType: 'trick_normal',
    shortDesc: '所有其他角色需出【杀】否则伤 1 血',
    desc: '出牌阶段使用，所有其他角色依次须打出一张【杀】，否则受到你造成的 1 点伤害。',
  },
  wuxie: {
    key: 'wuxie',
    name: '无懈可击',
    type: 'trick',
    subType: 'trick_normal',
    shortDesc: '锦囊生效前抵消其效果或反制无懈',
    desc: '目标锦囊牌生效前，抵消其对一名角色产生的效果，或抵消另一张【无懈可击】的效果。',
  },
  lebusishu: {
    key: 'lebusishu',
    name: '乐不思蜀',
    type: 'trick',
    subType: 'trick_delay',
    shortDesc: '延时锦囊：判定非红桃跳过出牌阶段',
    desc: '出牌阶段对一名其他角色使用，置入其判定区。目标判定阶段进行判定：若结果不为红桃，其跳过本回合出牌阶段。',
  },
  bingliang: {
    key: 'bingliang',
    name: '兵粮寸断',
    type: 'trick',
    subType: 'trick_delay',
    shortDesc: '延时锦囊（距1）：判定非梅花跳过摸牌',
    desc: '出牌阶段对距离为 1 的一名其他角色使用，置入其判定区。目标判定阶段进行判定：若结果不为梅花，其跳过本回合摸牌阶段。',
  },
  shandian: {
    key: 'shandian',
    name: '闪电',
    type: 'trick',
    subType: 'trick_delay',
    shortDesc: '延时锦囊：判定♠2~9受3点雷电伤害',
    desc: '出牌阶段对自己使用，置入判定区。判定阶段若结果为黑桃 2~9，受到 3 点雷电伤害并弃置；否则顺时针移至下家判定区。',
  },
  zhuge_crossbow: {
    key: 'zhuge_crossbow',
    name: '诸葛连弩',
    type: 'equip',
    subType: 'equip_weapon',
    slot: 'weapon',
    attackRange: 1,
    shortDesc: '武器（范围1）：出【杀】无次数限制',
    desc: '武器牌，攻击范围 1。装备后，出牌阶段你使用【杀】无次数限制。',
  },
  qinggang_sword: {
    key: 'qinggang_sword',
    name: '青釭剑',
    type: 'equip',
    subType: 'equip_weapon',
    slot: 'weapon',
    attackRange: 2,
    shortDesc: '武器（范围2）：无视目标防具',
    desc: '武器牌，攻击范围 2。锁定技，你使用【杀】无视目标角色的防具效果。',
  },
  renwang_shield: {
    key: 'renwang_shield',
    name: '仁王盾',
    type: 'equip',
    subType: 'equip_armor',
    slot: 'armor',
    shortDesc: '防具：黑色【杀】对你无效',
    desc: '防具牌。锁定技，黑色的【杀】对你无效。',
  },
  bagua_array: {
    key: 'bagua_array',
    name: '八卦阵',
    type: 'equip',
    subType: 'equip_armor',
    slot: 'armor',
    shortDesc: '防具：需出【闪】时判定红视为出【闪】',
    desc: '防具牌。每当你需要使用或打出一张【闪】时，你可以进行判定：若结果为红色，视为你使用或打出了一张【闪】。',
  },
};

export type DeckCardTuple = readonly [CardKey, Suit, Rank];

// 108 张标准扩充牌堆（点数严格采用 1~13 数字，直接支持花色/颜色/点数拼点、判定与多人开局换牌）
export const STANDARD_MINI_DECK_SPEC: DeckCardTuple[] = [
  // 20 张【杀】（12 黑，8 红）
  ['strike', 'spade', 7],
  ['strike', 'spade', 8],
  ['strike', 'spade', 8],
  ['strike', 'spade', 9],
  ['strike', 'spade', 9],
  ['strike', 'spade', 10],
  ['strike', 'spade', 10],
  ['strike', 'club', 2],
  ['strike', 'club', 3],
  ['strike', 'club', 4],
  ['strike', 'club', 6],
  ['strike', 'club', 8],
  ['strike', 'heart', 10],
  ['strike', 'heart', 10],
  ['strike', 'heart', 11],
  ['strike', 'diamond', 6],
  ['strike', 'diamond', 7],
  ['strike', 'diamond', 8],
  ['strike', 'diamond', 9],
  ['strike', 'diamond', 13],

  // 10 张【闪】（全红）
  ['dodge', 'heart', 2],
  ['dodge', 'heart', 2],
  ['dodge', 'heart', 13],
  ['dodge', 'diamond', 2],
  ['dodge', 'diamond', 2],
  ['dodge', 'diamond', 4],
  ['dodge', 'diamond', 5],
  ['dodge', 'diamond', 7],
  ['dodge', 'diamond', 8],
  ['dodge', 'diamond', 11],

  // 6 张【桃】（全红）
  ['peach', 'heart', 3],
  ['peach', 'heart', 4],
  ['peach', 'heart', 6],
  ['peach', 'heart', 7],
  ['peach', 'heart', 9],
  ['peach', 'diamond', 12],

  // 4 张【无中生有】
  ['wuzhong', 'heart', 7],
  ['wuzhong', 'heart', 8],
  ['wuzhong', 'heart', 9],
  ['wuzhong', 'heart', 11],

  // 4 张【过河拆桥】
  ['guohe', 'spade', 3],
  ['guohe', 'spade', 4],
  ['guohe', 'spade', 12],
  ['guohe', 'club', 3],

  // 4 张【顺手牵羊】
  ['shunshou', 'spade', 3],
  ['shunshou', 'spade', 4],
  ['shunshou', 'diamond', 3],
  ['shunshou', 'diamond', 4],

  // 3 张【决斗】
  ['duel', 'spade', 1],
  ['duel', 'club', 1],
  ['duel', 'diamond', 1],

  // 3 张【南蛮入侵】
  ['nanman', 'spade', 7],
  ['nanman', 'spade', 13],
  ['nanman', 'club', 7],

  // 4 张【无懈可击】
  ['wuxie', 'spade', 11],
  ['wuxie', 'club', 12],
  ['wuxie', 'club', 13],
  ['wuxie', 'diamond', 12],

  // 6 张延时锦囊（3 乐不思蜀 + 2 兵粮寸断 + 1 闪电）
  ['lebusishu', 'heart', 6],
  ['lebusishu', 'club', 6],
  ['lebusishu', 'spade', 6],
  ['bingliang', 'spade', 10],
  ['bingliang', 'club', 4],
  ['shandian', 'spade', 1],

  // 8 张装备牌（诸葛连弩、青釭剑、仁王盾、八卦阵各 2 张）
  ['zhuge_crossbow', 'club', 1],
  ['zhuge_crossbow', 'diamond', 1],
  ['qinggang_sword', 'spade', 6],
  ['qinggang_sword', 'spade', 6],
  ['renwang_shield', 'club', 2],
  ['renwang_shield', 'spade', 2],
  ['bagua_array', 'spade', 2],
  ['bagua_array', 'club', 2],

  // 扩充 36 张（总计 108 张，适配 2v2 / 5人身份场与开局手气卡换牌）
  ['strike', 'spade', 2],
  ['strike', 'spade', 4],
  ['strike', 'spade', 5],
  ['strike', 'spade', 6],
  ['strike', 'club', 5],
  ['strike', 'club', 7],
  ['strike', 'club', 9],
  ['strike', 'club', 10],
  ['strike', 'heart', 3],
  ['strike', 'heart', 12],
  ['strike', 'diamond', 5],
  ['strike', 'diamond', 10],
  ['dodge', 'heart', 8],
  ['dodge', 'heart', 9],
  ['dodge', 'heart', 11],
  ['dodge', 'diamond', 3],
  ['dodge', 'diamond', 6],
  ['dodge', 'diamond', 9],
  ['dodge', 'diamond', 10],
  ['dodge', 'diamond', 12],
  ['peach', 'heart', 5],
  ['peach', 'heart', 8],
  ['peach', 'heart', 12],
  ['peach', 'diamond', 3],
  ['wuzhong', 'heart', 5],
  ['wuzhong', 'heart', 10],
  ['guohe', 'spade', 5],
  ['guohe', 'club', 4],
  ['shunshou', 'spade', 11],
  ['shunshou', 'diamond', 11],
  ['duel', 'spade', 5],
  ['nanman', 'club', 13],
  ['wuxie', 'spade', 13],
  ['wuxie', 'heart', 1],
  ['shandian', 'heart', 12],
  ['qinggang_sword', 'spade', 6],
];

export function createCardFromSpec(id: string, key: CardKey, suit: Suit, rank: Rank): Card {
  const def = CARD_DEFS[key];
  return {
    id,
    key: def.key,
    name: def.name,
    type: def.type,
    subType: def.subType,
    slot: def.slot,
    attackRange: def.attackRange,
    suit,
    rank,
    color: getSuitColor(suit),
    nature: def.nature,
    shortDesc: def.shortDesc,
    desc: def.desc,
  };
}

export function buildStandardMiniDeck(): Card[] {
  return STANDARD_MINI_DECK_SPEC.map(([key, suit, rank], idx) =>
    createCardFromSpec(`c${idx + 1}`, key, suit, rank),
  );
}
