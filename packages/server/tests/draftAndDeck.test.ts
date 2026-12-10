import { describe, expect, it } from 'vitest';
import { buildStandardMiniDeck } from '../src/data/cards.js';
import { DeckManager } from '../src/engine/deck/deckManager.js';
import { HeroDraftService } from '../src/engine/draft/heroDraftService.js';
import { Identity5Mode } from '../src/engine/modes/identity.js';
import { SkillRegistry } from '../src/engine/skills/registry.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

describe('DeckManager & HeroDraftService', () => {
  const heroRepo = new StaticHeroRepository();
  const skillRegistry = new SkillRegistry();
  const heroes = heroRepo.getAll({ enabledOnly: true });
  const toDetail = (h: (typeof heroes)[number]) => ({
    ...h,
    skills: h.skillIds.map((id) => skillRegistry.getMeta(id)),
  });

  it('牌堆默认 108 张且牌堆摸空时自动将弃牌堆洗回', () => {
    const deck = new DeckManager(buildStandardMiniDeck());
    expect(deck.getDrawCount()).toBe(108);
    const first106 = deck.draw(106);
    expect(first106).toHaveLength(106);
    deck.discard(first106);
    let reshuffled = false;
    const more = deck.draw(5, () => {
      reshuffled = true;
    });
    expect(reshuffled).toBe(true);
    expect(more).toHaveLength(5);
    expect(deck.debugAllManagedCardIds().length + more.length).toBe(108);
  });

  it('随机 5 选 1：每槽仅可刷新 1 次且不与同人物撞车，保留 unpickedHeroes', () => {
    const draft = new HeroDraftService({
      roomId: 'T001',
      modeId: 'duel_1v1',
      draftMode: 'random_5',
      seats: [
        { seatIndex: 0, name: '玩家', isAI: false },
        { seatIndex: 1, name: '人机', isAI: true },
      ],
      availableHeroes: heroes,
      toHeroDetail: toDetail,
    });

    const view1 = draft.getViewForSeat(0);
    expect(view1.slots).toHaveLength(5);
    expect(new Set(view1.slots.map((s) => s.hero.code)).size).toBe(5);
    const oldHeroId = view1.slots[0].hero.id;

    expect(draft.rerollSlot(0, 0).ok).toBe(true);
    const view2 = draft.getViewForSeat(0);
    expect(view2.slots[0].hero.id).not.toBe(oldHeroId);
    expect(view2.slots[0].rerollsLeft).toBe(0);
    expect(draft.rerollSlot(0, 0).ok).toBe(false);

    expect(draft.selectHero(0, view2.slots[0].hero.id).ok).toBe(true);
    expect(draft.isAllConfirmed()).toBe(true);
    const done = draft.finalize();
    expect(done.selections.size).toBe(2);
    expect(done.unpickedHeroes.length).toBeGreaterThan(20);
  });

  it('随机 7 选 1 与自由单选均正常工作', () => {
    const draft7 = new HeroDraftService({
      roomId: 'T002',
      modeId: 'duel_1v1',
      draftMode: 'random_7',
      seats: [
        { seatIndex: 0, name: '玩家', isAI: false },
        { seatIndex: 1, name: '人机', isAI: true },
      ],
      availableHeroes: heroes,
      toHeroDetail: toDetail,
    });
    expect(draft7.getViewForSeat(0).slots).toHaveLength(7);

    const freeDraft = new HeroDraftService({
      roomId: 'T003',
      modeId: 'duel_1v1',
      draftMode: 'free_pick',
      seats: [
        { seatIndex: 0, name: '玩家', isAI: false },
        { seatIndex: 1, name: '人机', isAI: true },
      ],
      availableHeroes: heroes,
      toHeroDetail: toDetail,
    });
    expect(freeDraft.getViewForSeat(0).allHeroes.length).toBe(heroes.length);
    const jxSunquan = heroRepo.getByCode('sunquan').find((h) => h.edition === 'limit')!;
    expect(freeDraft.selectHero(0, jxSunquan.id).ok).toBe(true);
    expect(freeDraft.isAllConfirmed()).toBe(true);
  });

  it('身份场选将前可见自身身份、出牌次序（1~5号位）与已锁定主公的武将', () => {
    const mode = new Identity5Mode();
    const assignments = mode.assignSeats(5, () => 0.9999); // 0主 1忠 2反 3反 4内
    const firstTurnSeat = mode.getFirstTurnSeat(assignments);
    const draft = new HeroDraftService({
      roomId: 'T004',
      modeId: 'identity_5',
      draftMode: 'random_5',
      seats: [
        { seatIndex: 0, name: 'AI主', isAI: true },
        { seatIndex: 1, name: '玩家忠', isAI: false },
        { seatIndex: 2, name: 'AI反1', isAI: true },
        { seatIndex: 3, name: 'AI反2', isAI: true },
        { seatIndex: 4, name: 'AI内', isAI: true },
      ],
      assignments,
      firstTurnSeat,
      availableHeroes: heroes,
      toHeroDetail: toDetail,
    });

    const view1 = draft.getViewForSeat(1);
    expect(view1.viewerRole).toBe('loyalist');
    expect(view1.viewerTurnOrder).toBe(2);
    expect(view1.totalSeats).toBe(5);
    // 1 号位为主公且可见已选武将；其他非主公身份不暴露
    expect(view1.seats[0].turnOrder).toBe(1);
    expect(view1.seats[0].role).toBe('lord');
    expect(view1.seats[0].roleVisible).toBe(true);
    expect(view1.seats[0].chosenHeroName).toBeTruthy();
    expect(view1.seats[2].roleVisible).toBe(false);
    expect(view1.seats[2].chosenHeroName).toBeUndefined();
  });
});
