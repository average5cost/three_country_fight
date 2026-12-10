import type { IMatchRecordRepository, MatchRecord } from './interfaces.js';

export class InMemoryMatchRecordRepository implements IMatchRecordRepository {
  private readonly records: MatchRecord[] = [];
  private readonly maxSize: number;

  constructor(maxSize = 50) {
    this.maxSize = maxSize;
  }

  async save(record: MatchRecord): Promise<void> {
    this.records.unshift(record);
    if (this.records.length > this.maxSize) {
      this.records.length = this.maxSize;
    }
  }

  async listRecent(limit = 20): Promise<MatchRecord[]> {
    return this.records.slice(0, limit);
  }
}
