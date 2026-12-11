import type { Card } from '@sgs/shared';

export type RandomFn = () => number;

/**
 * 洗牌与牌堆管理模块（DeckManager）：
 * 负责牌堆构建、Fisher-Yates 均匀洗牌、摸牌、牌堆空时弃牌堆回收重洗、结算区牌追踪（支持奸雄/天妒/洛神获取实体牌）。
 */
export class DeckManager {
  private drawPile: Card[] = [];
  private discardPile: Card[] = [];
  private resolvingPile: Card[] = [];
  private readonly rng: RandomFn;

  constructor(initialCards: Card[], rng: RandomFn = Math.random) {
    this.rng = rng;
    this.drawPile = [...initialCards];
    this.shuffleInPlace(this.drawPile);
  }

  shuffleInPlace<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  getDrawCount(): number {
    return this.drawPile.length;
  }

  getDiscardCount(): number {
    return this.discardPile.length;
  }

  getResolvingCount(): number {
    return this.resolvingPile.length;
  }

  getTopDiscard(): Card | null {
    return this.discardPile.length > 0 ? this.discardPile[this.discardPile.length - 1] : null;
  }

  private ensureDrawPile(onReshuffle?: () => void): boolean {
    if (this.drawPile.length > 0) return true;
    if (this.discardPile.length === 0) return false;
    this.drawPile = this.discardPile.splice(0, this.discardPile.length);
    this.shuffleInPlace(this.drawPile);
    onReshuffle?.();
    return true;
  }

  drawOne(onReshuffle?: () => void): Card | null {
    if (!this.ensureDrawPile(onReshuffle)) return null;
    return this.drawPile.pop() ?? null;
  }

  draw(count: number, onReshuffle?: () => void): Card[] {
    const drawn: Card[] = [];
    for (let i = 0; i < count; i++) {
      const card = this.drawOne(onReshuffle);
      if (!card) break;
      drawn.push(card);
    }
    return drawn;
  }

  /**
   * 开局手气卡换牌：将原有手牌放回摸牌堆、重新洗牌并等量抽取新牌，保证卡牌严格守恒。
   */
  returnAndRedraw(oldCards: Card[]): Card[] {
    const count = oldCards.length;
    this.drawPile.push(...oldCards);
    this.shuffleInPlace(this.drawPile);
    return this.draw(count);
  }

  drawFromBottomOne(onReshuffle?: () => void): Card | null {
    if (!this.ensureDrawPile(onReshuffle)) return null;
    return this.drawPile.shift() ?? null;
  }

  drawFromBottom(count: number, onReshuffle?: () => void): Card[] {
    const drawn: Card[] = [];
    for (let i = 0; i < count; i++) {
      const card = this.drawFromBottomOne(onReshuffle);
      if (!card) break;
      drawn.push(card);
    }
    return drawn;
  }

  /**
   * 从牌堆中随机检索并抽取一张满足条件的牌（如诸葛果【祈禳】获得随机锦囊牌）。
   */
  drawRandomMatching(pred: (c: Card) => boolean, onReshuffle?: () => void): Card | null {
    if (!this.ensureDrawPile(onReshuffle)) return null;
    const indices: number[] = [];
    for (let i = 0; i < this.drawPile.length; i++) {
      if (pred(this.drawPile[i])) indices.push(i);
    }
    if (indices.length === 0) return null;
    const pickIdx = indices[Math.floor(this.rng() * indices.length)];
    return this.drawPile.splice(pickIdx, 1)[0] ?? null;
  }

  /**
   * 置于牌堆顶：cards[0] 为牌堆最顶端（下一张最先摸到/判定），依次向下。
   */
  putToTop(cards: Card[]): void {
    for (let i = cards.length - 1; i >= 0; i--) {
      this.drawPile.push(cards[i]);
    }
  }

  /**
   * 置于牌堆底：按从浅到深顺序传入，cards[cards.length - 1] 位于最底端（自底摸牌如许攸最先摸到）。
   */
  putToBottom(cards: Card[]): void {
    for (const card of cards) {
      this.drawPile.unshift(card);
    }
  }

  putToResolving(cards: Card[]): void {
    for (const c of cards) {
      if (!this.resolvingPile.some((existing) => existing.id === c.id)) {
        this.resolvingPile.push(c);
      }
    }
  }

  /**
   * 将指定牌从结算区移入弃牌堆（若已被奸雄/天妒/洛神拿走，则自动跳过，保证牌堆绝对守恒）。
   */
  flushResolvingToDiscard(cardIds: string[]): Card[] {
    const moved: Card[] = [];
    for (const id of cardIds) {
      const idx = this.resolvingPile.findIndex((c) => c.id === id);
      if (idx !== -1) {
        const [card] = this.resolvingPile.splice(idx, 1);
        this.discardPile.push(card);
        moved.push(card);
      }
    }
    return moved;
  }

  discard(cards: Card[]): void {
    for (const c of cards) {
      // 防止重复加入
      const rIdx = this.resolvingPile.findIndex((x) => x.id === c.id);
      if (rIdx !== -1) this.resolvingPile.splice(rIdx, 1);
      if (!this.discardPile.some((x) => x.id === c.id)) {
        this.discardPile.push(c);
      }
    }
  }

  /**
   * 检查指定实体牌集合当前是否仍在结算区或弃牌堆可被获得（如曹操【奸雄】、郭嘉【天妒】）。
   */
  canClaimCards(cardIds: string[]): boolean {
    if (cardIds.length === 0) return false;
    return cardIds.some(
      (id) =>
        this.resolvingPile.some((c) => c.id === id) ||
        this.discardPile.some((c) => c.id === id),
    );
  }

  claimCards(cardIds: string[]): Card[] {
    const claimed: Card[] = [];
    for (const id of cardIds) {
      const rIdx = this.resolvingPile.findIndex((c) => c.id === id);
      if (rIdx !== -1) {
        claimed.push(this.resolvingPile.splice(rIdx, 1)[0]);
        continue;
      }
      const dIdx = this.discardPile.findIndex((c) => c.id === id);
      if (dIdx !== -1) {
        claimed.push(this.discardPile.splice(dIdx, 1)[0]);
      }
    }
    return claimed;
  }

  /** 校验工具：返回当前牌堆管理内的全部实体牌 ID */
  debugAllManagedCardIds(): string[] {
    return [
      ...this.drawPile.map((c) => c.id),
      ...this.discardPile.map((c) => c.id),
      ...this.resolvingPile.map((c) => c.id),
    ];
  }
}
