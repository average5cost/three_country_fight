import type {
  Faction,
  GameModeId,
  HeroEdition,
  HeroProfile,
} from '@sgs/shared';

export interface HeroQueryFilter {
  implementedOnly?: boolean;
  enabledOnly?: boolean;
  editions?: HeroEdition[];
  factions?: Faction[];
  pack?: string;
}

/**
 * 武将静态数据仓储接口。
 * v0.1 使用内存静态配置实现（StaticHeroRepository）；
 * 后续若接入 SQLite / PostgreSQL 管理后台或玩家解锁将池，只需替换此接口实现，规则引擎无需改动。
 */
export interface IHeroRepository {
  getAll(filter?: HeroQueryFilter): HeroProfile[];
  getById(id: string): HeroProfile | undefined;
  getByCode(code: string): HeroProfile[];
}

export interface MatchRecord {
  id: string;
  roomId: string;
  modeId: GameModeId;
  turns: number;
  winnerSeats: number[];
  players: Array<{
    seatIndex: number;
    name: string;
    isAI: boolean;
    heroId: string;
    heroName: string;
    role: string;
    alive: boolean;
  }>;
  finishedAt: string;
}

/**
 * 对局战绩仓储接口（数据库预留口子）。
 * v0.1 使用内存环形缓存实现；后续接 SQLite / PostgreSQL 即可支持宿舍战绩榜与胜率统计。
 */
export interface IMatchRecordRepository {
  save(record: MatchRecord): Promise<void>;
  listRecent(limit?: number): Promise<MatchRecord[]>;
}
