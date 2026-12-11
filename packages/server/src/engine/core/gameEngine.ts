import {
  getSuitColor,
  type ActionArrowView,
  type Card,
  type CardColor,
  type CardKey,
  type CardUse,
  type ClientAction,
  type ClientGameView,
  type DamageFeedbackView,
  type DamageNature,
  type EquipSlot,
  type GameLogEntry,
  type HeroDetailView,
  type HeroProfile,
  type Phase,
  type Suit,
  type TableCardView,
  type TargetZoneCardOption,
  type UsableConvertSkillView,
} from '@sgs/shared';
import { buildStandardMiniDeck, CARD_DEFS, type CardDefinition } from '../../data/cards.js';
import { CardHandlerRegistry } from '../cards/registry.js';
import { DeckManager, type RandomFn } from '../deck/deckManager.js';
import type { GameModeStrategy, SeatAssignment } from '../modes/base.js';
import { calculateSeatDistance, getAttackRange as calcWeaponRange } from '../rules/distance.js';
import { SkillRegistry } from '../skills/registry.js';
import type { ConversionContext, SkillDefinition } from '../skills/types.js';
import { executeClientAction, type ActionResult } from './actionExecutor.js';
import { executeApplyDamage, executeLoseHp } from './damageService.js';
import { runSkillHookChain } from './hookRunner.js';
import { executeJudge } from './judgeService.js';
import { getAllEquipSlots } from './legalPlayHelper.js';
import { initMulliganPhase, type MulliganSeatState } from './mulliganService.js';
import { executePindian } from './pindianService.js';
import { startTurn } from './turnRunner.js';
import { executeAskWuxie } from './wuxieService.js';
import {
  createEmptyTurnFlags,
  type InternalPendingRequest,
  type JudgeResult,
  type PendingResponsePayload,
  type PindianResult,
  type PlayerState,
} from './types.js';
import { projectGameView } from './viewProjector.js';

export interface EngineSeatInput {
  seatIndex: number;
  name: string;
  isAI: boolean;
  connected?: boolean;
  hero: HeroProfile;
}

export interface EngineInitOptions {
  roomId: string;
  mode: GameModeStrategy;
  seats: EngineSeatInput[];
  presetAssignments?: SeatAssignment[];
  unpickedHeroes?: HeroProfile[];
  skillRegistry?: SkillRegistry;
  cardRegistry?: CardHandlerRegistry;
  initialCards?: Card[];
  rng?: RandomFn;
  autoStart?: boolean;
  enableMulligan?: boolean;
  enableBlindDelay?: boolean;
  onStateChange?: () => void;
}

export class GameEngine {
  readonly roomId: string;
  readonly mode: GameModeStrategy;
  readonly deck: DeckManager;
  readonly skillRegistry: SkillRegistry;
  readonly cardRegistry: CardHandlerRegistry;
  readonly players: PlayerState[];
  readonly unpickedHeroes: HeroProfile[];
  readonly enableBlindDelay: boolean;

  turnNumber = 0;
  currentSeat = 0;
  firstTurnSeat = 0;
  extraTurnQueue: number[] = [];
  guhuoUsedThisTurn = false;
  shenxianUsedThisTurn = false;
  tuntianQueue: number[] = [];
  phase: Phase = 'prepare';
  mulliganState: Map<number, MulliganSeatState> | null = null;
  winnerSeats: number[] = [];
  winnerText: string | null = null;
  pendingRequest: InternalPendingRequest | null = null;
  tableCards: TableCardView[] = [];
  activeArrow: ActionArrowView | null = null;
  lastDamage: DamageFeedbackView | null = null;
  logs: GameLogEntry[] = [];

  private readonly rng: RandomFn;
  private readonly onStateChangeCb?: () => void;
  private nextLogId = 1;
  private nextTableSeq = 1;
  private nextReqId = 1;
  private nextDamageSeq = 1;
  private nextArrowSeq = 1;

  constructor(options: EngineInitOptions) {
    this.roomId = options.roomId;
    this.mode = options.mode;
    this.rng = options.rng ?? Math.random;
    this.enableBlindDelay = Boolean(options.enableBlindDelay);
    this.onStateChangeCb = options.onStateChange;
    this.skillRegistry = options.skillRegistry ?? new SkillRegistry();
    this.cardRegistry = options.cardRegistry ?? new CardHandlerRegistry();
    this.unpickedHeroes = [...(options.unpickedHeroes ?? [])];
    this.deck = new DeckManager(options.initialCards ?? buildStandardMiniDeck(), this.rng);

    const assignments =
      options.presetAssignments ?? this.mode.assignSeats(options.seats.length, this.rng);
    this.players = options.seats.map((seat, idx) => {
      const assign = assignments[idx];
      const maxHp = seat.hero.maxHp + assign.extraMaxHp;
      const initHp = Math.min(maxHp, (seat.hero.initialHp ?? seat.hero.maxHp) + assign.extraMaxHp);
      return {
        seatIndex: seat.seatIndex,
        // 对局提示、响应询问与日志统一称呼武将名，避免出现“人机4号”或默认昵称干扰身份
        name: seat.hero.name,
        nickname: seat.name,
        isAI: seat.isAI,
        connected: seat.connected ?? true,
        role: assign.role,
        roleVisibleToAll: assign.roleVisibleToAll,
        team: assign.team,
        hero: seat.hero,
        hp: initHp,
        maxHp,
        lastTurnEndHp: initHp,
        alive: true,
        flipped: false,
        hand: [],
        equip: { weapon: null, armor: null, horsePlus: null, horseMinus: null },
        judgeArea: [],
        activeSkills: seat.hero.skillIds.map((id) => ({
          id,
          source: 'innate',
          disabledUntilEndOfTurn: false,
        })),
        usedLimitedSkills: new Set<string>(),
        marks: {},
        zones: {},
        turnFlags: createEmptyTurnFlags(),
      };
    });

    this.players.forEach((p, idx) => {
      const count = this.mode.getInitialHandCount(assignments[idx], idx);
      p.hand.push(...this.deck.draw(count));
    });
    for (const p of this.players) {
      for (const skill of this.getEnabledSkills(p)) {
        skill.hooks?.onGameStart?.(this, p);
      }
    }

    const firstSeat = this.mode.getFirstTurnSeat(assignments);
    this.firstTurnSeat = firstSeat;
    this.currentSeat = firstSeat;
    this.addLog('system', `对局开始！模式：${this.mode.metadata.name}。`);

    if (options.autoStart !== false) {
      if (options.enableMulligan) {
        initMulliganPhase(this);
      } else {
        startTurn(this, firstSeat);
      }
    }
  }

  random(): number {
    return this.rng();
  }

  getPlayer(seatIndex: number): PlayerState {
    return this.players[seatIndex];
  }

  getClockwiseAliveSeats(startSeat: number): number[] {
    const n = this.players.length;
    const result: number[] = [];
    for (let offset = 0; offset < n; offset++) {
      const seat = (startSeat + offset) % n;
      if (this.players[seat]?.alive) result.push(seat);
    }
    return result;
  }

  getOtherAliveSeats(fromSeat: number): number[] {
    return this.getClockwiseAliveSeats(fromSeat).filter((s) => s !== fromSeat);
  }

  getEnabledSkills(player: PlayerState): SkillDefinition[] {
    const chanyuanActive =
      player.hp <= 1 && player.activeSkills.some((rs) => rs.id === 'yuji_chanyuan');
    const list: SkillDefinition[] = [];
    for (const rs of player.activeSkills) {
      if (rs.disabledUntilEndOfTurn) continue;
      if (chanyuanActive && rs.id !== 'yuji_chanyuan') continue;
      const def = this.skillRegistry.get(rs.id);
      if (!def) continue;
      // 主公技仅在角色身份为「主公」时生效
      if (def.meta.category === 'lord' && player.role !== 'lord') continue;
      list.push(def);
    }
    return list;
  }

  acquireSkill(
    seatIndex: number,
    skillId: string,
    source: 'acquired' | 'huashen' = 'acquired',
    temporaryUntilEndOfTurn = false,
  ): void {
    const player = this.getPlayer(seatIndex);
    if (!player || player.activeSkills.some((s) => s.id === skillId)) return;
    player.activeSkills.push({
      id: skillId,
      source,
      disabledUntilEndOfTurn: false,
      temporaryUntilEndOfTurn,
    });
  }

  disableNonCompulsorySkills(seatIndex: number): void {
    const player = this.getPlayer(seatIndex);
    if (!player) return;
    for (const rs of player.activeSkills) {
      const def = this.skillRegistry.get(rs.id);
      if (def && def.meta.category !== 'compulsory') {
        rs.disabledUntilEndOfTurn = true;
      }
    }
  }

  flipPlayer(seatIndex: number): void {
    const player = this.getPlayer(seatIndex);
    if (!player || !player.alive) return;
    player.flipped = !player.flipped;
    this.addLog(
      'skill',
      `${player.name}将武将牌翻面（当前：${player.flipped ? '背面朝上，将跳过下回合' : '正面朝上'}）。`,
    );
  }

  scheduleExtraTurn(seatIndex: number): void {
    this.extraTurnQueue.push(seatIndex);
  }

  toHeroDetail(hero: HeroProfile): HeroDetailView {
    return {
      ...hero,
      skills: hero.skillIds.map((id) => this.skillRegistry.getMeta(id)),
    };
  }

  getCardDef(key: CardKey): CardDefinition {
    return CARD_DEFS[key];
  }

  getEffectiveSuit(card: Card, _owner: PlayerState): Suit {
    return card.suit;
  }

  getEffectiveColor(card: Card, owner: PlayerState): CardColor {
    return getSuitColor(this.getEffectiveSuit(card, owner));
  }

  getDistance(fromSeat: number, toSeat: number): number {
    const from = this.getPlayer(fromSeat);
    if (from?.turnFlags.meibuDistanceOneSeats.includes(toSeat)) return 1;
    return calculateSeatDistance(this.players, fromSeat, toSeat, (f, t) => {
      let mod = 0;
      for (const skill of this.getEnabledSkills(f)) {
        if (skill.modifiers?.distanceFrom) {
          mod += skill.modifiers.distanceFrom(this, f, t);
        }
      }
      return mod;
    });
  }

  getAttackRange(player: PlayerState): number {
    return calcWeaponRange(player);
  }

  getHandLimit(player: PlayerState): number {
    let limit = Math.max(0, player.hp) + player.turnFlags.extraHandLimit;
    for (const skill of this.getEnabledSkills(player)) {
      if (skill.modifiers?.handLimit) {
        limit = skill.modifiers.handLimit(this, player, limit);
      }
    }
    return Math.max(0, limit);
  }

  getStrikeLimit(player: PlayerState): number {
    if (player.equip.weapon?.key === 'zhuge_crossbow') return 999;
    for (const skill of this.getEnabledSkills(player)) {
      if (skill.modifiers?.unlimitedStrike?.(this, player)) return 999;
    }
    return 1 + player.turnFlags.extraStrikeLimit;
  }

  canUseAnotherStrike(player: PlayerState, cardUse?: CardUse): boolean {
    if (player.turnFlags.noStrikeThisTurn) return false;
    if ((player.zones['liang']?.length ?? 0) > 0) return false;
    if (cardUse && cardUse.effectiveSuit !== 'none' && player.turnFlags.unlimitedSuits.includes(cardUse.effectiveSuit)) {
      return true;
    }
    if (
      cardUse &&
      player.turnFlags.qiangwuRank !== undefined &&
      cardUse.sourceCards.length === 1 &&
      cardUse.sourceCards[0].rank > player.turnFlags.qiangwuRank
    ) {
      return true;
    }
    if (player.turnFlags.xiongluanTargetSeat !== undefined) return true;
    return player.turnFlags.strikesUsed < this.getStrikeLimit(player);
  }

  canTargetWithCard(target: PlayerState, cardKey: CardKey, cardUse?: CardUse): boolean {
    if (target.abolishedJudge && (cardKey === 'lebusishu' || cardKey === 'bingliang' || cardKey === 'shandian')) {
      return false;
    }
    for (const skill of this.getEnabledSkills(target)) {
      if (skill.modifiers?.canBeTargetedByCard?.(this, target, cardKey, cardUse) === false) {
        return false;
      }
    }
    return true;
  }

  ignoresStrikeDistance(player: PlayerState, cardUse: CardUse, targetSeat?: number): boolean {
    if (
      targetSeat !== undefined &&
      player.turnFlags.xiongluanTargetSeat === targetSeat
    ) {
      return true;
    }
    if (
      cardUse.effectiveSuit !== 'none' &&
      player.turnFlags.unlimitedSuits.includes(cardUse.effectiveSuit)
    ) {
      return true;
    }
    if (
      player.turnFlags.qiangwuRank !== undefined &&
      cardUse.sourceCards.length === 1 &&
      cardUse.sourceCards[0].rank < player.turnFlags.qiangwuRank
    ) {
      return true;
    }
    return this.getEnabledSkills(player).some((s) =>
      s.modifiers?.ignoreStrikeDistance?.(this, player, cardUse),
    );
  }

  ignoresTrickDistance(player: PlayerState, cardUse?: CardUse, targetSeat?: number): boolean {
    if (targetSeat !== undefined && player.turnFlags.xiongluanTargetSeat === targetSeat) {
      return true;
    }
    if (
      cardUse &&
      cardUse.effectiveSuit !== 'none' &&
      player.turnFlags.unlimitedSuits.includes(cardUse.effectiveSuit)
    ) {
      return true;
    }
    return this.getEnabledSkills(player).some((s) => s.modifiers?.ignoreTrickDistance?.(this, player));
  }

  getRequiredDodgesForStrike(attacker: PlayerState, target: PlayerState): number {
    let required = 1;
    for (const skill of this.getEnabledSkills(attacker)) {
      if (skill.modifiers?.requiredDodgesForStrike) {
        required = Math.max(required, skill.modifiers.requiredDodgesForStrike(this, attacker, target));
      }
    }
    const attackerFemale = (attacker.genderOverride ?? attacker.hero.gender) === 'female';
    if (attackerFemale && this.getEnabledSkills(target).some((s) => s.meta.id === 'lin_roulin')) {
      required = Math.max(required, 2);
    }
    return required;
  }

  getRequiredStrikesForDuel(source: PlayerState, responder: PlayerState): number {
    let required = 1;
    for (const skill of this.getEnabledSkills(source)) {
      if (skill.modifiers?.requiredStrikesForDuel) {
        required = Math.max(required, skill.modifiers.requiredStrikesForDuel(this, source, responder));
      }
    }
    return required;
  }

  getUsableConversions(player: PlayerState, context: ConversionContext): UsableConvertSkillView[] {
    const result: UsableConvertSkillView[] = [];
    for (const skill of this.getEnabledSkills(player)) {
      if (!skill.conversions) continue;
      for (const spec of skill.conversions) {
        if (!spec.contexts.includes(context)) continue;
        if (spec.canUseInContext && !spec.canUseInContext(this, player, context)) continue;

        const validHandCardIds = player.hand
          .filter((c) => spec.cardFilter(this, player, c))
          .map((c) => c.id);
        const validEquipSlots: EquipSlot[] = spec.allowEquip
          ? getAllEquipSlots().filter((slot) => {
              const card = player.equip[slot];
              return card ? spec.cardFilter(this, player, card) : false;
            })
          : [];

        if (validHandCardIds.length > 0 || validEquipSlots.length > 0) {
          result.push({
            skillId: skill.meta.id,
            skillName: skill.meta.name,
            asCardKey: spec.asCardKey,
            asCardName: this.getCardDef(spec.asCardKey).name,
            validHandCardIds,
            validEquipSlots,
            hint: spec.hint,
          });
        }
      }
    }
    return result;
  }

  buildConvertedCardUse(
    player: PlayerState,
    skillId: string,
    asCardKey: CardKey,
    context: ConversionContext,
    handCardIds: string[],
    equipSlots: EquipSlot[],
  ): CardUse | null {
    const skill = this.getEnabledSkills(player).find((s) => s.meta.id === skillId);
    const spec = skill?.conversions?.find(
      (c) => c.asCardKey === asCardKey && c.contexts.includes(context),
    );
    if (!skill || !spec) return null;
    if (spec.canUseInContext && !spec.canUseInContext(this, player, context)) return null;
    if (handCardIds.length + equipSlots.length !== 1) return null;

    let card: Card | undefined;
    if (handCardIds.length === 1) {
      card = player.hand.find((c) => c.id === handCardIds[0]);
    } else if (equipSlots.length === 1 && spec.allowEquip) {
      card = player.equip[equipSlots[0]] ?? undefined;
    }
    if (!card || !spec.cardFilter(this, player, card)) return null;

    const def = this.getCardDef(asCardKey);
    return {
      asCardKey,
      asCardName: def.name,
      sourceCards: [card],
      effectiveSuit: this.getEffectiveSuit(card, player),
      effectiveColor: this.getEffectiveColor(card, player),
      nature: def.nature ?? 'normal',
      skillId: skill.meta.id,
      skillName: skill.meta.name,
    };
  }

  consumeResponseCard(
    player: PlayerState,
    payload: PendingResponsePayload,
    expectedCardKey: CardKey,
  ): CardUse | null {
    const ctx: ConversionContext =
      expectedCardKey === 'dodge'
        ? 'ask_dodge'
        : expectedCardKey === 'peach'
          ? 'ask_peach'
          : expectedCardKey === 'wuxie'
            ? 'ask_wuxie'
            : 'ask_strike';

    if (payload.skillId) {
      const built = this.buildConvertedCardUse(
        player,
        payload.skillId,
        expectedCardKey,
        ctx,
        payload.handCardIds ?? [],
        payload.equipSlots ?? [],
      );
      if (!built) return null;
      const src = built.sourceCards[0];
      if ((payload.handCardIds?.length ?? 0) === 1) {
        this.removeHandCards(player.seatIndex, [src.id]);
      } else if (payload.equipSlots?.[0]) {
        this.removeEquipCard(player.seatIndex, payload.equipSlots[0]);
      }
      return built;
    }

    const cardId = payload.handCardIds?.[0];
    if (!cardId) return null;
    const card = player.hand.find((c) => c.id === cardId && c.key === expectedCardKey);
    if (!card) return null;
    this.removeHandCards(player.seatIndex, [card.id]);
    return {
      asCardKey: card.key,
      asCardName: card.name,
      sourceCards: [card],
      effectiveSuit: this.getEffectiveSuit(card, player),
      effectiveColor: this.getEffectiveColor(card, player),
      nature: card.nature ?? 'normal',
    };
  }

  getTargetZoneOptions(targetSeat: number, includeJudge = false): TargetZoneCardOption[] {
    const target = this.getPlayer(targetSeat);
    if (!target || !target.alive) return [];
    const opts: TargetZoneCardOption[] = [];
    for (let i = 0; i < target.hand.length; i++) {
      opts.push({ zone: 'hand', index: i, label: `手牌 #${i + 1}（暗置）` });
    }
    const slotLabels: Record<EquipSlot, string> = {
      weapon: '武器',
      armor: '防具',
      horsePlus: '+1马',
      horseMinus: '-1马',
    };
    for (const slot of getAllEquipSlots()) {
      const card = target.equip[slot];
      if (card) {
        opts.push({ zone: slot, card, label: `${slotLabels[slot]}：【${card.name}】` });
      }
    }
    if (includeJudge) {
      target.judgeArea.forEach((card, idx) => {
        opts.push({ zone: 'judge', index: idx, card, label: `判定区：【${card.name}】` });
      });
    }
    return opts;
  }

  addLog(level: GameLogEntry['level'], text: string): void {
    this.logs.push({ id: this.nextLogId++, turn: this.turnNumber, level, text });
    if (this.logs.length > 160) {
      this.logs.splice(0, this.logs.length - 160);
    }
  }

  clearTableCards(): void {
    this.tableCards = [];
  }

  clearActionArrow(): void {
    this.activeArrow = null;
  }

  recordActionArrow(
    fromSeat: number,
    toSeats: number[],
    label: string,
    kind: ActionArrowView['kind'],
  ): void {
    const valid = toSeats.filter((s) => s !== fromSeat);
    if (valid.length === 0) {
      this.activeArrow = null;
      return;
    }
    this.activeArrow = {
      seq: this.nextArrowSeq++,
      fromSeat,
      toSeats: valid,
      label,
      kind,
    };
  }

  recordDamageFeedback(
    targetSeat: number,
    amount: number,
    nature: DamageNature,
    isHpLoss: boolean,
  ): void {
    this.lastDamage = {
      seq: this.nextDamageSeq++,
      targetSeat,
      amount,
      nature,
      isHpLoss,
    };
  }

  recordTableCard(actorSeat: number, cardUse: CardUse, note?: string): void {
    const actor = this.getPlayer(actorSeat);
    this.tableCards.push({
      seq: this.nextTableSeq++,
      actorSeat,
      actorName: actor.name,
      asCardKey: cardUse.asCardKey,
      asCardName: cardUse.asCardName,
      sourceCards: [...cardUse.sourceCards],
      skillName: cardUse.skillName,
      note,
    });
    if (this.tableCards.length > 4) {
      this.tableCards.splice(0, this.tableCards.length - 4);
    }
  }

  drawCards(seatIndex: number, count: number): Card[] {
    const player = this.getPlayer(seatIndex);
    if (!player || !player.alive || count <= 0) return [];
    const fromBottom = this.getEnabledSkills(player).some((s) => s.meta.id === 'yin_cunmu');
    const onReshuffle = () => {
      this.addLog('system', '牌堆已空，已将弃牌堆重新洗牌！');
    };
    const drawn = fromBottom
      ? this.deck.drawFromBottom(count, onReshuffle)
      : this.deck.draw(count, onReshuffle);
    player.hand.push(...drawn);
    return drawn;
  }

  checkShangshi(player: PlayerState): void {
    if (!player.alive || this.phase === 'game_over') return;
    if (!this.getEnabledSkills(player).some((s) => s.meta.id === 'yj_shangshi')) return;
    const missing = Math.max(0, player.maxHp - player.hp);
    const need = missing - player.hand.length;
    if (need <= 0) return;
    const drawn = this.drawCards(player.seatIndex, need);
    if (drawn.length > 0) {
      this.addLog('skill', `${player.name}发动【伤逝】，将手牌补至 ${player.hand.length} 张！`);
    }
  }

  discardCardsWithNotify(actorSeat: number, cards: Card[]): void {
    if (cards.length === 0) return;
    this.deck.discard(cards);
    const actor = this.getPlayer(actorSeat);
    if (!actor || this.phase === 'game_over') return;
    for (const seat of this.getClockwiseAliveSeats(this.currentSeat)) {
      const owner = this.getPlayer(seat);
      if (!owner.alive) continue;
      for (const skill of this.getEnabledSkills(owner)) {
        skill.hooks?.onGlobalCardsDiscarded?.(this, owner, actor, cards);
      }
    }
  }

  removeHandCards(seatIndex: number, cardIds: string[]): Card[] {
    const player = this.getPlayer(seatIndex);
    const hadCards = player.hand.length > 0;
    const removed: Card[] = [];
    for (const id of cardIds) {
      const idx = player.hand.findIndex((c) => c.id === id);
      if (idx !== -1) {
        removed.push(player.hand.splice(idx, 1)[0]);
      }
    }
    if (hadCards && removed.length > 0 && player.hand.length === 0 && player.alive && this.phase !== 'game_over') {
      for (const skill of this.getEnabledSkills(player)) {
        skill.hooks?.onHandEmpty?.(this, player);
      }
    }
    if (removed.length > 0) {
      this.checkShangshi(player);
      this.queueTuntianIfNeeded(player);
    }
    return removed;
  }

  removeEquipCard(seatIndex: number, slot: EquipSlot): Card | null {
    const player = this.getPlayer(seatIndex);
    const card = player.equip[slot];
    if (!card) return null;
    player.equip[slot] = null;
    if (player.alive && this.phase !== 'game_over') {
      for (const skill of this.getEnabledSkills(player)) {
        skill.hooks?.onEquipLost?.(this, player, card);
      }
      this.queueTuntianIfNeeded(player);
    }
    return card;
  }

  queueTuntianIfNeeded(player: PlayerState): void {
    if (
      !player.alive ||
      this.phase === 'game_over' ||
      this.phase === 'mulligan' ||
      player.seatIndex === this.currentSeat
    ) {
      return;
    }
    if (!this.getEnabledSkills(player).some((s) => s.meta.id === 'shan_tuntian')) return;
    this.tuntianQueue.push(player.seatIndex);
  }

  flushTuntianQueue(onAllDone?: () => void): void {
    if (this.pendingRequest || this.phase === 'game_over' || this.tuntianQueue.length === 0) {
      onAllDone?.();
      return;
    }
    const seat = this.tuntianQueue.shift()!;
    const player = this.getPlayer(seat);
    if (!player?.alive || !this.getEnabledSkills(player).some((s) => s.meta.id === 'shan_tuntian')) {
      this.flushTuntianQueue(onAllDone);
      return;
    }
    this.requestConfirmSkill(
      seat,
      'shan_tuntian',
      '屯田',
      '回合外失去了牌，是否发动【屯田】进行判定（非红桃置于武将牌上作为「田」）？',
      (accepted) => {
        if (!accepted || !player.alive || this.phase === 'game_over') {
          this.flushTuntianQueue(onAllDone);
          return;
        }
        this.runJudge(seat, '屯田', (result) => {
          if (result.suit !== 'heart' && this.deck.canClaimCards([result.card.id])) {
            const [claimed] = this.deck.claimCards([result.card.id]);
            if (claimed) {
              player.zones['tian'] = [...(player.zones['tian'] ?? []), claimed];
              player.marks['tian'] = player.zones['tian'].length;
              this.addLog(
                'skill',
                `${player.name}【屯田】判定非红桃，将【${claimed.name}】置为「田」（当前 田${player.marks['tian']}）！`,
              );
            }
          } else {
            this.addLog('info', `${player.name}【屯田】判定为红桃，未能获得「田」。`);
          }
          this.flushTuntianQueue(onAllDone);
        });
      },
    );
  }

  equipCard(seatIndex: number, card: Card): void {
    const player = this.getPlayer(seatIndex);
    if (!card.slot || !player.alive || player.abolishedEquip) {
      this.deck.discard([card]);
      return;
    }
    this.deck.claimCards([card.id]);
    if (player.equip[card.slot]) {
      const old = this.removeEquipCard(seatIndex, card.slot);
      if (old) this.deck.discard([old]);
    }
    player.equip[card.slot] = card;
    this.addLog('action', `${player.name}装备了【${card.name}】。`);
    for (const skill of this.getEnabledSkills(player)) {
      skill.hooks?.onEquipPlaced?.(this, player, card);
    }
  }

  placeJudgeCard(targetSeat: number, card: Card): void {
    const target = this.getPlayer(targetSeat);
    if (!target || !target.alive) return;
    this.deck.claimCards([card.id]);
    target.judgeArea.push(card);
    this.addLog('action', `【${card.name}】被置入了${target.name}的判定区。`);
  }

  heal(seatIndex: number, amount: number): void {
    const player = this.getPlayer(seatIndex);
    if (!player || !player.alive || amount <= 0) return;
    player.hp = Math.min(player.maxHp, player.hp + amount);
  }

  loseHp(targetSeat: number, amount: number, onComplete: () => void): void {
    executeLoseHp(this, targetSeat, amount, onComplete);
  }

  applyDamage(
    targetSeat: number,
    sourceSeat: number | null,
    amount: number,
    sourceCards: Card[],
    nature: DamageNature,
    viaCardKey: CardKey | undefined,
    onComplete: () => void,
  ): void {
    executeApplyDamage(this, targetSeat, sourceSeat, amount, sourceCards, nature, viaCardKey, onComplete);
  }

  runJudge(judgedSeat: number, reason: string, onComplete: (result: JudgeResult) => void): void {
    executeJudge(this, judgedSeat, reason, onComplete);
  }

  runPindian(initiatorSeat: number, targetSeat: number, onComplete: (result: PindianResult | null) => void): void {
    executePindian(this, initiatorSeat, targetSeat, onComplete);
  }

  askWuxie(
    trickKey: CardKey,
    trickName: string,
    trickTargetSeat: number,
    onResolved: (nullified: boolean) => void,
  ): void {
    executeAskWuxie(this, trickKey, trickName, trickTargetSeat, onResolved);
  }

  runStrikeTargetedHooks(
    attacker: PlayerState,
    target: PlayerState,
    strikeCtx: { unblockable: boolean; cardUse?: CardUse },
    onComplete: () => void,
  ): void {
    runSkillHookChain(
      this,
      attacker,
      (skill, next) => {
        if (!attacker.alive || !target.alive) {
          next();
          return;
        }
        skill.hooks!.onStrikeTargeted!(this, attacker, target, strikeCtx, next);
      },
      onComplete,
      {
        timingLabel: '使用【杀】指定目标后',
        match: (s) =>
          Boolean(s.hooks?.onStrikeTargeted) &&
          (!s.hooks?.canTriggerStrikeTargeted ||
            s.hooks.canTriggerStrikeTargeted(this, attacker, target, strikeCtx)),
      },
    );
  }

  runBecomingStrikeTargetHooks(
    attacker: PlayerState,
    target: PlayerState,
    strikeCtx: { unblockable: boolean; cancelled?: boolean; cardUse?: CardUse },
    onComplete: () => void,
  ): void {
    runSkillHookChain(
      this,
      target,
      (skill, next) => skill.hooks!.onBecomingStrikeTarget!(this, attacker, target, strikeCtx, next),
      onComplete,
      { timingLabel: '成为【杀】目标时', match: (s) => Boolean(s.hooks?.onBecomingStrikeTarget) },
    );
  }

  runBecomingDuelTargetHooks(actor: PlayerState, target: PlayerState, onComplete: () => void): void {
    runSkillHookChain(
      this,
      target,
      (skill, next) => skill.hooks!.onBecomingDuelTarget!(this, actor, target, next),
      onComplete,
      { timingLabel: '成为【决斗】目标时', match: (s) => Boolean(s.hooks?.onBecomingDuelTarget) },
    );
  }

  runAfterDodgeHooks(player: PlayerState, onComplete: () => void): void {
    runSkillHookChain(
      this,
      player,
      (skill, next) => skill.hooks!.onAfterDodgePlayed!(this, player, next),
      onComplete,
      { timingLabel: '打出【闪】后', match: (s) => Boolean(s.hooks?.onAfterDodgePlayed) },
    );
  }

  killPlayer(victimSeat: number, killerSeat: number | null): void {
    const victim = this.getPlayer(victimSeat);
    if (!victim.alive) return;
    victim.alive = false;

    const handAndEquip: Card[] = [...victim.hand.splice(0, victim.hand.length)];
    for (const slot of getAllEquipSlots()) {
      const eq = victim.equip[slot];
      if (eq) {
        handAndEquip.push(eq);
        victim.equip[slot] = null;
      }
    }
    const judgeAndZones: Card[] = [...victim.judgeArea.splice(0, victim.judgeArea.length)];
    for (const zoneCards of Object.values(victim.zones)) {
      judgeAndZones.push(...zoneCards.splice(0, zoneCards.length));
    }
    this.addLog('system', `${victim.name} 阵亡！`);

    // 曹丕【行殇】：其他角色阵亡时获得其全部手牌与装备牌
    let xingshangClaimed = false;
    if (handAndEquip.length > 0) {
      for (const seat of this.getClockwiseAliveSeats(this.currentSeat)) {
        const owner = this.getPlayer(seat);
        if (!owner.alive || owner.seatIndex === victimSeat) continue;
        const skill = this.getEnabledSkills(owner).find((s) => s.meta.id === 'lin_xingshang');
        if (skill) {
          owner.hand.push(...handAndEquip);
          xingshangClaimed = true;
          this.addLog(
            'skill',
            `${owner.name}触发【行殇】，获得了${victim.name}的全部 ${handAndEquip.length} 张牌！`,
          );
          break;
        }
      }
    }
    this.deck.discard(xingshangClaimed ? judgeAndZones : [...handAndEquip, ...judgeAndZones]);

    const victory = this.mode.checkVictory(this.players);
    if (victory.finished) {
      this.phase = 'game_over';
      this.pendingRequest = null;
      this.winnerSeats = victory.winnerSeats;
      this.winnerText = victory.winnerText;
      if (victory.winnerText) this.addLog('system', victory.winnerText);
      return;
    }

    const killer = killerSeat !== null ? this.getPlayer(killerSeat) : null;
    const effects = this.mode.onPlayerKilled?.(killer, victim, this.players) ?? [];
    for (const eff of effects) {
      const target = this.getPlayer(eff.targetSeat);
      if (!target || !target.alive) continue;
      if (eff.log) this.addLog('system', eff.log);
      if (eff.drawCards && eff.drawCards > 0) {
        this.drawCards(target.seatIndex, eff.drawCards);
      }
      if (eff.discardAllHandAndEquip) {
        const dropHand = this.removeHandCards(
          target.seatIndex,
          target.hand.map((c) => c.id),
        );
        const dropEquips: Card[] = [];
        for (const slot of getAllEquipSlots()) {
          const eq = this.removeEquipCard(target.seatIndex, slot);
          if (eq) dropEquips.push(eq);
        }
        this.deck.discard([...dropHand, ...dropEquips]);
      }
    }
  }

  setPending(req: Omit<InternalPendingRequest, 'id'>): void {
    this.pendingRequest = { ...req, id: `req_${this.nextReqId++}` };
  }

  /**
   * 防时间泄密暗置等待：当无人持有【无懈可击】/【闪】/【杀】/【桃】时，
   * 在真实联机/人机对局中保持与正常响应一致的短暂停顿，避免通过瞬间结算暴露手牌信息。
   */
  requestBlindWait(
    prompt: string,
    onContinue: () => void,
    durationMs = 1200,
    highlightSeat?: number,
  ): void {
    if (!this.enableBlindDelay || this.phase === 'game_over') {
      onContinue();
      return;
    }
    this.setPending({
      type: 'blind_wait',
      targetSeat: -1,
      highlightSeat,
      prompt,
      canCancel: false,
      waitDurationMs: durationMs,
      resolve: () => onContinue(),
    });
  }

  resolveBlindWait(requestId: string): boolean {
    const req = this.pendingRequest;
    if (!req || req.type !== 'blind_wait' || req.id !== requestId) return false;
    this.pendingRequest = null;
    req.resolve({});
    this.notifyStateChange();
    return true;
  }

  requestConfirmSkill(
    targetSeat: number,
    skillId: string,
    skillName: string,
    prompt: string,
    onResolve: (accepted: boolean) => void,
  ): void {
    this.setPending({
      type: 'confirm_skill',
      targetSeat,
      prompt,
      canCancel: true,
      skillId,
      skillName,
      resolve: (payload) => {
        onResolve(Boolean(payload.accepted && !payload.cancel));
      },
    });
  }

  requestChooseTargetCard(
    chooserSeat: number,
    targetSeat: number,
    prompt: string,
    onPicked: (card: Card | null) => void,
    includeJudge = false,
  ): void {
    const options = this.getTargetZoneOptions(targetSeat, includeJudge);
    if (options.length === 0) {
      onPicked(null);
      return;
    }
    this.setPending({
      type: 'choose_target_card',
      targetSeat: chooserSeat,
      prompt,
      canCancel: false,
      targetSeatOfChoice: targetSeat,
      targetCardOptions: options,
      resolve: (payload) => {
        const target = this.getPlayer(targetSeat);
        if (!target || !target.alive) {
          onPicked(null);
          return;
        }
        const zone = payload.targetZone ?? options[0].zone;
        if (zone === 'hand') {
          if (target.hand.length === 0) {
            onPicked(null);
            return;
          }
          const idx =
            payload.targetHandIndex !== undefined && payload.targetHandIndex < target.hand.length
              ? payload.targetHandIndex
              : Math.floor(this.rng() * target.hand.length);
          const picked = target.hand[idx];
          this.removeHandCards(targetSeat, [picked.id]);
          onPicked(picked);
          return;
        }
        if (zone === 'judge') {
          if (target.judgeArea.length === 0) {
            onPicked(null);
            return;
          }
          const idx =
            payload.targetHandIndex !== undefined && payload.targetHandIndex < target.judgeArea.length
              ? payload.targetHandIndex
              : target.judgeArea.length - 1;
          const [picked] = target.judgeArea.splice(idx, 1);
          onPicked(picked ?? null);
          return;
        }
        const eq = this.removeEquipCard(targetSeat, zone);
        onPicked(eq);
      },
    });
  }

  handleAction(seatIndex: number, action: ClientAction): ActionResult {
    return executeClientAction(this, seatIndex, action);
  }

  notifyStateChange(): void {
    this.onStateChangeCb?.();
  }

  getViewForSeat(viewerSeat: number): ClientGameView {
    return projectGameView(this, viewerSeat);
  }

  debugGetAllCardIds(): string[] {
    const ids = [...this.deck.debugAllManagedCardIds()];
    for (const p of this.players) {
      for (const c of p.hand) ids.push(c.id);
      for (const c of p.judgeArea) ids.push(c.id);
      for (const slot of getAllEquipSlots()) {
        const eq = p.equip[slot];
        if (eq) ids.push(eq.id);
      }
      for (const zoneCards of Object.values(p.zones)) {
        for (const c of zoneCards) ids.push(c.id);
      }
    }
    return ids;
  }
}
