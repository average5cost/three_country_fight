import {
  DRAFT_MODE_META,
  type DraftMode,
  type DraftSeatStatus,
  type DraftSlotView,
  type DraftStateView,
  type GameModeId,
  type HeroDetailView,
  type HeroProfile,
  type PlayerRole,
} from '@sgs/shared';
import type { RandomFn } from '../deck/deckManager.js';
import type { SeatAssignment } from '../modes/base.js';

export interface DraftSeatConfig {
  seatIndex: number;
  name: string;
  isAI: boolean;
}

interface InternalDraftSlot {
  slotIndex: number;
  hero: HeroProfile;
  rerollsLeft: number;
}

interface InternalSeatDraft {
  seatIndex: number;
  name: string;
  isAI: boolean;
  slots: InternalDraftSlot[];
  seenCodes: Set<string>;
  selectedHeroId: string | null;
  confirmed: boolean;
}

export interface CompletedDraftResult {
  selections: Map<number, HeroProfile>;
  unpickedHeroes: HeroProfile[];
}

/**
 * 随机选将与单槽换将模块（HeroDraftService）：
 * 支持三种模式：
 * 1. free_pick：自由单选
 * 2. random_5：随机分配 5 名不同人物候选，每槽允许刷新更换 1 次
 * 3. random_7：随机分配 7 名不同人物候选，每槽允许刷新更换 1 次
 * 选将完毕后保留未登场武将池 unpickedHeroes，为后续左慈【化身/新生】等机制提供数据源。
 */
export class HeroDraftService {
  private readonly roomId: string;
  private readonly modeId: GameModeId;
  private readonly draftMode: DraftMode;
  private readonly allHeroes: HeroProfile[];
  private readonly heroDetailMap: Map<string, HeroDetailView>;
  private readonly seats: Map<number, InternalSeatDraft> = new Map();
  private readonly assignmentMap: Map<number, SeatAssignment> = new Map();
  private readonly firstTurnSeat: number;
  private readonly remainingPool: HeroProfile[] = [];
  private readonly rng: RandomFn;

  constructor(params: {
    roomId: string;
    modeId: GameModeId;
    draftMode: DraftMode;
    seats: DraftSeatConfig[];
    assignments?: SeatAssignment[];
    firstTurnSeat?: number;
    availableHeroes: HeroProfile[];
    toHeroDetail: (hero: HeroProfile) => HeroDetailView;
    rng?: RandomFn;
  }) {
    this.roomId = params.roomId;
    this.modeId = params.modeId;
    this.draftMode = params.draftMode;
    this.firstTurnSeat = params.firstTurnSeat ?? 0;
    for (const a of params.assignments ?? []) {
      this.assignmentMap.set(a.seatIndex, a);
    }
    this.allHeroes = [...params.availableHeroes];
    this.rng = params.rng ?? Math.random;
    this.heroDetailMap = new Map(
      this.allHeroes.map((h) => [h.id, params.toHeroDetail(h)]),
    );

    // 按人物 code 去重打乱构建候选抽将池（同一人物在单局抽将池内随机只出现一个版本，避免标/界撞车）
    const byCode = new Map<string, HeroProfile[]>();
    for (const hero of this.allHeroes) {
      const list = byCode.get(hero.code) ?? [];
      list.push(hero);
      byCode.set(hero.code, list);
    }

    const deduplicatedPool: HeroProfile[] = [];
    for (const versions of byCode.values()) {
      const pickedVersion = versions[Math.floor(this.rng() * versions.length)];
      deduplicatedPool.push(pickedVersion);
    }
    this.shuffle(deduplicatedPool);
    this.remainingPool.push(...deduplicatedPool);

    const meta = DRAFT_MODE_META[this.draftMode];
    for (const seat of params.seats) {
      const seatDraft: InternalSeatDraft = {
        seatIndex: seat.seatIndex,
        name: seat.name,
        isAI: seat.isAI,
        slots: [],
        seenCodes: new Set<string>(),
        selectedHeroId: null,
        confirmed: false,
      };

      if (this.draftMode !== 'free_pick') {
        // AI 仅预留 1 个槽位，为 2v2 / 5人身份场的真人玩家留足候选与换将池
        const desiredCount = seat.isAI ? 1 : meta.candidateCount;
        for (let i = 0; i < desiredCount; i++) {
          let hero = this.popHeroExcluding(seatDraft.seenCodes);
          if (!hero) {
            hero = this.allHeroes.find((h) => !seatDraft.seenCodes.has(h.code)) ?? null;
          }
          if (!hero) break;
          seatDraft.seenCodes.add(hero.code);
          seatDraft.slots.push({
            slotIndex: i,
            hero,
            rerollsLeft: meta.rerollsPerSlot,
          });
        }
      }

      this.seats.set(seat.seatIndex, seatDraft);
    }

    // AI 自动选将（在非自由模式下从自己的候选槽随机选；自由模式下在真人锁定后再避免撞车或先选一名）
    for (const seatDraft of this.seats.values()) {
      if (seatDraft.isAI) {
        if (seatDraft.slots.length > 0) {
          const pick = seatDraft.slots[Math.floor(this.rng() * seatDraft.slots.length)].hero;
          seatDraft.selectedHeroId = pick.id;
          seatDraft.confirmed = true;
        } else if (this.remainingPool.length > 0) {
          const pick = this.remainingPool.pop()!;
          seatDraft.selectedHeroId = pick.id;
          seatDraft.confirmed = true;
        }
      }
    }
  }

  private shuffle<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  private popHeroExcluding(excludedCodes: Set<string>): HeroProfile | null {
    const idx = this.remainingPool.findIndex((h) => !excludedCodes.has(h.code));
    if (idx === -1) return null;
    return this.remainingPool.splice(idx, 1)[0];
  }

  private hasAvailableRerollHero(excludedCodes: Set<string>): boolean {
    return this.remainingPool.some((h) => !excludedCodes.has(h.code));
  }

  rerollSlot(seatIndex: number, slotIndex: number): { ok: true } | { ok: false; error: string } {
    if (this.draftMode === 'free_pick') {
      return { ok: false, error: '自由单选模式不需要刷新换将' };
    }
    const seat = this.seats.get(seatIndex);
    if (!seat) return { ok: false, error: '无效座位' };
    if (seat.confirmed) return { ok: false, error: '已锁定武将，无法再刷新' };

    const slot = seat.slots.find((s) => s.slotIndex === slotIndex);
    if (!slot) return { ok: false, error: '无效候选槽位' };
    if (slot.rerollsLeft <= 0) return { ok: false, error: '该槽位已用完刷新次数' };

    const replacement = this.popHeroExcluding(seat.seenCodes);
    if (!replacement) {
      return { ok: false, error: '剩余武将池已空，无法更换' };
    }

    seat.seenCodes.add(replacement.code);
    slot.hero = replacement;
    slot.rerollsLeft -= 1;
    if (seat.selectedHeroId && !seat.slots.some((s) => s.hero.id === seat.selectedHeroId)) {
      seat.selectedHeroId = null;
    }
    return { ok: true };
  }

  selectHero(seatIndex: number, heroId: string): { ok: true } | { ok: false; error: string } {
    const seat = this.seats.get(seatIndex);
    if (!seat) return { ok: false, error: '无效座位' };
    if (seat.confirmed) return { ok: false, error: '你已确认出战武将' };

    let chosenHero: HeroProfile | undefined;
    if (this.draftMode === 'free_pick') {
      chosenHero = this.allHeroes.find((h) => h.id === heroId);
      if (!chosenHero) return { ok: false, error: '未找到该武将' };

      // 自由单选时如果与 AI 已预选的同名人物撞车，自动给 AI 另换一个不冲突的武将
      for (const other of this.seats.values()) {
        if (other.seatIndex === seatIndex) continue;
        const otherHero = this.allHeroes.find((h) => h.id === other.selectedHeroId);
        if (otherHero && otherHero.code === chosenHero.code) {
          if (other.isAI) {
            const usedCodes = new Set<string>([chosenHero!.code]);
            for (const s of this.seats.values()) {
              const h = this.allHeroes.find((x) => x.id === s.selectedHeroId);
              if (h) usedCodes.add(h.code);
            }
            const alt = this.allHeroes.find((h) => !usedCodes.has(h.code));
            if (alt) other.selectedHeroId = alt.id;
          } else {
            return { ok: false, error: `其他玩家已选择同名人物【${chosenHero.name}】，请选择其他武将` };
          }
        }
      }
    } else {
      const slot = seat.slots.find((s) => s.hero.id === heroId);
      if (!slot) return { ok: false, error: '只能从你的当前候选槽位中选择武将' };
      chosenHero = slot.hero;
    }

    seat.selectedHeroId = chosenHero.id;
    seat.confirmed = true;
    return { ok: true };
  }

  isAllConfirmed(): boolean {
    for (const seat of this.seats.values()) {
      if (!seat.confirmed || !seat.selectedHeroId) return false;
    }
    return true;
  }

  finalize(): CompletedDraftResult {
    const selections = new Map<number, HeroProfile>();
    const pickedCodes = new Set<string>();
    for (const seat of this.seats.values()) {
      const hero = this.allHeroes.find((h) => h.id === seat.selectedHeroId);
      if (!hero) {
        throw new Error(`Seat ${seat.seatIndex} has not finalized hero selection`);
      }
      selections.set(seat.seatIndex, hero);
      pickedCodes.add(hero.code);
    }

    const unpickedHeroes = this.allHeroes.filter((h) => !pickedCodes.has(h.code));
    return { selections, unpickedHeroes };
  }

  getViewForSeat(viewerSeat: number): DraftStateView {
    const seat = this.seats.get(viewerSeat);
    if (!seat) {
      throw new Error(`Unknown draft viewer seat ${viewerSeat}`);
    }

    const canRerollFromPool = this.hasAvailableRerollHero(seat.seenCodes);
    const slots: DraftSlotView[] = seat.slots.map((slot) => ({
      slotIndex: slot.slotIndex,
      hero: this.heroDetailMap.get(slot.hero.id)!,
      rerollsLeft: slot.rerollsLeft,
      canReroll: !seat.confirmed && slot.rerollsLeft > 0 && canRerollFromPool,
    }));

    const totalSeats = this.seats.size;
    const calcTurnOrder = (seatIdx: number) =>
      ((seatIdx - this.firstTurnSeat + totalSeats) % totalSeats) + 1;

    const seatsStatus: DraftSeatStatus[] = Array.from(this.seats.values())
      .map((s) => {
        const assign = this.assignmentMap.get(s.seatIndex);
        const role: PlayerRole = assign?.role ?? 'duelist';
        const roleVisible = s.seatIndex === viewerSeat || Boolean(assign?.roleVisibleToAll);
        const hero = s.selectedHeroId ? this.allHeroes.find((h) => h.id === s.selectedHeroId) : undefined;
        // 自己与已锁定的明置主公可展示已选武将（方便忠/反/内参考主公选将）
        const revealHero = s.seatIndex === viewerSeat || role === 'lord';
        return {
          seatIndex: s.seatIndex,
          turnOrder: calcTurnOrder(s.seatIndex),
          name: s.name,
          isAI: s.isAI,
          role,
          roleVisible,
          confirmed: s.confirmed,
          chosenHeroName: revealHero && hero ? hero.name : undefined,
        };
      })
      .sort((a, b) => a.turnOrder - b.turnOrder);

    const viewerAssign = this.assignmentMap.get(viewerSeat);
    return {
      roomId: this.roomId,
      modeId: this.modeId,
      draftMode: this.draftMode,
      viewerSeat,
      viewerRole: viewerAssign?.role ?? 'duelist',
      viewerTurnOrder: calcTurnOrder(viewerSeat),
      totalSeats,
      slots,
      allHeroes:
        this.draftMode === 'free_pick'
          ? this.allHeroes.map((h) => this.heroDetailMap.get(h.id)!)
          : [],
      selectedHeroId: seat.selectedHeroId,
      confirmed: seat.confirmed,
      remainingPoolCount: this.remainingPool.filter((h) => !seat.seenCodes.has(h.code)).length,
      seats: seatsStatus,
    };
  }
}
