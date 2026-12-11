import { describe, expect, it } from 'vitest';
import { createCardFromSpec } from '../src/data/cards.js';
import { GameEngine } from '../src/engine/core/gameEngine.js';
import { startTurn } from '../src/engine/core/turnRunner.js';
import { Duel1v1Mode } from '../src/engine/modes/duel1v1.js';
import { Identity5Mode } from '../src/engine/modes/identity.js';
import { StaticHeroRepository } from '../src/repositories/staticHeroRepository.js';

const heroRepo = new StaticHeroRepository();

describe('诸葛亮【观星】展示数量、拖拽排序、判定/摸牌/牌堆底顺序与脱敏', () => {
  it('界诸葛亮存活>3人观5张、<=3人观3张，且准备阶段全沉底后结束阶段可二次观星', () => {
    const jxZgl = heroRepo.getById('JX-SHU06')!;
    const caocao = heroRepo.getById('WEI001')!;
    const engine = new GameEngine({
      roomId: 'GX5P',
      mode: new Identity5Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '界诸葛亮', isAI: false, hero: jxZgl },
        { seatIndex: 1, name: '曹操1', isAI: false, hero: caocao },
        { seatIndex: 2, name: '曹操2', isAI: false, hero: caocao },
        { seatIndex: 3, name: '曹操3', isAI: false, hero: caocao },
        { seatIndex: 4, name: '曹操4', isAI: false, hero: caocao },
      ],
    });

    // 5 人存活 -> 展示 5 张，且其他座位视角严禁看到观星卡牌
    startTurn(engine, 0);
    const selfView = engine.getViewForSeat(0).pending!;
    const otherView = engine.getViewForSeat(1).pending!;
    expect(selfView.type).toBe('arrange_deck');
    expect(selfView.arrangeCards).toHaveLength(5);
    expect(otherView.arrangeCards).toBeUndefined();

    // 准备阶段全部沉底 -> 记住牌堆底顺序（最右为底1，drawFromBottomOne 最先摸到）
    const bottomOrder = selfView.arrangeCards!.map((c) => c.id);
    expect(
      engine.handleAction(0, {
        type: 'RESPOND',
        requestId: selfView.id,
        topCardIds: [],
        bottomCardIds: bottomOrder,
      }).ok,
    ).toBe(true);
    expect(engine.phase).toBe('play');

    // 验证最右张（bottomOrder[4]）处于牌堆最底（许攸自底摸牌最先摸到）
    const bottom1 = engine.deck.drawFromBottomOne()!;
    const bottom2 = engine.deck.drawFromBottomOne()!;
    expect(bottom1.id).toBe(bottomOrder[4]);
    expect(bottom2.id).toBe(bottomOrder[3]);
    engine.deck.putToBottom([bottom2, bottom1]);

    // 2 名对手阵亡后仅剩 3 人 -> 结束阶段触发二次观星且改为展示 3 张
    engine.getPlayer(3).alive = false;
    engine.getPlayer(4).alive = false;
    engine.getPlayer(0).hand = [];
    expect(engine.handleAction(0, { type: 'END_PLAY_PHASE' }).ok).toBe(true);
    const endGx = engine.getViewForSeat(0).pending!;
    expect(endGx.type).toBe('arrange_deck');
    expect(endGx.arrangeMeta?.phase).toBe('end');
    expect(endGx.arrangeCards).toHaveLength(3);
  });

  it('标诸葛亮精准控顶：顶1红桃破【乐不思蜀】，顶2/顶3按顺序成为摸牌阶段手牌', () => {
    const stdZgl = heroRepo.getById('SHU006')!;
    const caocao = heroRepo.getById('WEI001')!;
    const engine = new GameEngine({
      roomId: 'GX2P',
      mode: new Duel1v1Mode(),
      autoStart: false,
      seats: [
        { seatIndex: 0, name: '标诸葛亮', isAI: false, hero: stdZgl },
        { seatIndex: 1, name: '曹操', isAI: false, hero: caocao },
      ],
    });
    const zgl = engine.getPlayer(0);
    zgl.hand = [];
    const lebu = createCardFromSpec('gx_lebu', 'lebusishu', 'diamond', 6);
    zgl.judgeArea.push(lebu);
    const heartCard = createCardFromSpec('gx_heart', 'peach', 'heart', 3);
    const topDrawCard = createCardFromSpec('gx_strike', 'strike', 'spade', 7);
    engine.deck.putToTop([topDrawCard, heartCard]);

    startTurn(engine, 0);
    const req = engine.getViewForSeat(0).pending!;
    expect(req.type).toBe('arrange_deck');
    expect(req.arrangeCards).toHaveLength(2);
    expect(req.arrangeMeta?.judgeHints[0]).toContain('乐不思蜀');

    // 将红桃调到顶1（判定牌），杀调到顶2（摸牌第1张）
    expect(
      engine.handleAction(0, {
        type: 'RESPOND',
        requestId: req.id,
        topCardIds: [heartCard.id, topDrawCard.id],
        bottomCardIds: [],
      }).ok,
    ).toBe(true);
    // 无懈阶段若有则取消
    while (engine.pendingRequest?.type === 'ask_wuxie') {
      engine.handleAction(engine.pendingRequest.targetSeat, {
        type: 'RESPOND',
        requestId: engine.pendingRequest.id,
        cancel: true,
      });
    }
    expect(engine.phase).toBe('play');
    expect(zgl.turnFlags.skipPlayPhase).toBe(false);
    expect(zgl.hand[0].id).toBe(topDrawCard.id);
  });
});
