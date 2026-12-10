import type {
  ClientMessage,
  DraftMode,
  HeroDetailView,
  HeroProfile,
  RoomStateView,
} from '@sgs/shared';
import { decideBotAction } from '../engine/ai/botController.js';
import { GameEngine } from '../engine/core/gameEngine.js';
import { HeroDraftService } from '../engine/draft/heroDraftService.js';
import { GameModeRegistry } from '../engine/modes/registry.js';
import { SkillRegistry } from '../engine/skills/registry.js';
import type { IHeroRepository, IMatchRecordRepository } from '../repositories/interfaces.js';
import type { ClientSession, GameRoom } from './roomTypes.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private readonly rooms = new Map<string, GameRoom>();
  readonly heroRepo: IHeroRepository;
  readonly matchRepo: IMatchRecordRepository;
  readonly modeRegistry: GameModeRegistry;
  readonly skillRegistry: SkillRegistry;
  private readonly aiDelayMs: number;

  constructor(deps: {
    heroRepo: IHeroRepository;
    matchRepo: IMatchRecordRepository;
    modeRegistry?: GameModeRegistry;
    skillRegistry?: SkillRegistry;
    aiDelayMs?: number;
  }) {
    this.heroRepo = deps.heroRepo;
    this.matchRepo = deps.matchRepo;
    this.modeRegistry = deps.modeRegistry ?? new GameModeRegistry();
    this.skillRegistry = deps.skillRegistry ?? new SkillRegistry();
    this.aiDelayMs = deps.aiDelayMs ?? 680;
  }

  toHeroDetail(hero: HeroProfile): HeroDetailView {
    return {
      ...hero,
      skills: hero.skillIds.map((id) => this.skillRegistry.getMeta(id)),
    };
  }

  async getAllHeroDetails(): Promise<HeroDetailView[]> {
    const heroes = await this.heroRepo.getAll({ enabledOnly: true });
    return heroes.map((h) => this.toHeroDetail(h));
  }

  async sendWelcome(client: ClientSession): Promise<void> {
    client.send({
      type: 'WELCOME',
      modes: this.modeRegistry.listMetadata(),
      heroes: await this.getAllHeroDetails(),
    });
  }

  listPublicRooms(): Array<{
    roomId: string;
    modeId: string;
    draftMode: DraftMode;
    status: string;
    players: number;
    maxPlayers: number;
  }> {
    return Array.from(this.rooms.values()).map((r) => ({
      roomId: r.roomId,
      modeId: r.modeId,
      draftMode: r.draftMode,
      status: r.status,
      players: r.seats.length,
      maxPlayers: r.maxPlayers,
    }));
  }

  private generateRoomId(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  private detachClient(client: ClientSession): void {
    if (!client.roomId) return;
    const room = this.rooms.get(client.roomId);
    if (room && client.seatIndex !== null) {
      const seat = room.seats.find((s) => s.seatIndex === client.seatIndex);
      if (seat && seat.client?.id === client.id) {
        seat.connected = false;
        seat.client = null;
        if (room.engine?.players[seat.seatIndex]) {
          room.engine.players[seat.seatIndex].connected = false;
        }
      }
      const anyHumanConnected = room.seats.some((s) => !s.isAI && s.connected);
      if (!anyHumanConnected) {
        if (room.aiTimer) clearTimeout(room.aiTimer);
        this.rooms.delete(room.roomId);
      } else {
        this.broadcastRoomState(room);
      }
    }
    client.roomId = null;
    client.seatIndex = null;
  }

  handleDisconnect(client: ClientSession): void {
    this.detachClient(client);
  }

  async handleMessage(client: ClientSession, msg: ClientMessage): Promise<void> {
    if (msg.type === 'CREATE_ROOM') {
      const mode = this.modeRegistry.get(msg.modeId);
      if (!mode || !mode.metadata.implemented) {
        client.send({ type: 'ERROR', message: '该游戏模式当前为预留框架，暂未开放对局' });
        return;
      }
      this.detachClient(client);
      const roomId = this.generateRoomId();
      const playerName = msg.playerName.trim().slice(0, 12) || '玩家1';
      const room: GameRoom = {
        roomId,
        modeId: msg.modeId,
        draftMode: msg.draftMode,
        maxPlayers: mode.metadata.playerCount,
        hostSeat: 0,
        status: 'waiting',
        seats: [
          { seatIndex: 0, name: playerName, isAI: false, connected: true, client },
        ],
        draftAssignments: null,
        draft: null,
        engine: null,
        aiTimer: null,
        startedAt: null,
        recordSaved: false,
      };
      client.roomId = roomId;
      client.seatIndex = 0;

      if (msg.vsAI) {
        for (let i = 1; i < room.maxPlayers; i++) {
          room.seats.push({
            seatIndex: i,
            name: room.maxPlayers === 2 ? '人机对手' : `人机 ${i + 1} 号`,
            isAI: true,
            connected: true,
            client: null,
          });
        }
        this.rooms.set(roomId, room);
        await this.beginDraft(room);
        return;
      }

      this.rooms.set(roomId, room);
      this.broadcastRoomState(room);
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      const code = msg.roomId.trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) {
        client.send({ type: 'ERROR', message: `未找到房间 ${code}` });
        return;
      }
      if (room.status !== 'waiting') {
        client.send({ type: 'ERROR', message: '该房间已开始游戏，无法加入' });
        return;
      }
      if (room.seats.length >= room.maxPlayers) {
        client.send({ type: 'ERROR', message: '该房间已满员' });
        return;
      }
      this.detachClient(client);
      const seatIndex = room.seats.length;
      const playerName = msg.playerName.trim().slice(0, 12) || `玩家${seatIndex + 1}`;
      room.seats.push({ seatIndex, name: playerName, isAI: false, connected: true, client });
      client.roomId = room.roomId;
      client.seatIndex = seatIndex;
      this.broadcastRoomState(room);
      return;
    }

    const room = client.roomId ? this.rooms.get(client.roomId) : undefined;
    if (!room || client.seatIndex === null) {
      client.send({ type: 'ERROR', message: '你当前不在房间内' });
      return;
    }

    if (msg.type === 'START_DRAFT') {
      if (client.seatIndex !== room.hostSeat) {
        client.send({ type: 'ERROR', message: '仅房主可以开始选将' });
        return;
      }
      if (msg.fillWithAI) {
        for (let i = room.seats.length; i < room.maxPlayers; i++) {
          room.seats.push({
            seatIndex: i,
            name: `人机 ${i + 1} 号`,
            isAI: true,
            connected: true,
            client: null,
          });
        }
      }
      if (room.seats.length < room.maxPlayers) {
        client.send({ type: 'ERROR', message: `人数不足（${room.seats.length}/${room.maxPlayers}）` });
        return;
      }
      await this.beginDraft(room);
      return;
    }

    await this.handleInRoomMessage(room, client, msg);
  }

  private async handleInRoomMessage(
    room: GameRoom,
    client: ClientSession,
    msg: ClientMessage,
  ): Promise<void> {
    const seatIndex = client.seatIndex!;

    if (msg.type === 'DRAFT_REROLL') {
      if (room.status !== 'drafting' || !room.draft) return;
      const res = room.draft.rerollSlot(seatIndex, msg.slotIndex);
      if (!res.ok) {
        client.send({ type: 'ERROR', message: res.error });
        return;
      }
      this.broadcastDraftState(room);
      return;
    }

    if (msg.type === 'DRAFT_SELECT') {
      if (room.status !== 'drafting' || !room.draft) return;
      const res = room.draft.selectHero(seatIndex, msg.heroId);
      if (!res.ok) {
        client.send({ type: 'ERROR', message: res.error });
        return;
      }
      if (room.draft.isAllConfirmed()) {
        this.startMatchFromDraft(room);
      } else {
        this.broadcastDraftState(room);
      }
      return;
    }

    if (msg.type === 'GAME_ACTION') {
      if (room.status !== 'playing' || !room.engine) return;
      const res = room.engine.handleAction(seatIndex, msg.action);
      if (!res.ok) {
        client.send({ type: 'ERROR', message: res.error });
        return;
      }
      this.onEngineUpdated(room);
      return;
    }

    if (msg.type === 'RESTART_ROOM') {
      if (msg.draftMode) room.draftMode = msg.draftMode;
      await this.beginDraft(room);
    }
  }

  private async beginDraft(room: GameRoom): Promise<void> {
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
    const mode = this.modeRegistry.get(room.modeId)!;
    const availableHeroes = await this.heroRepo.getAll({ enabledOnly: true });
    const assignments = mode.assignSeats(room.seats.length);
    const firstTurnSeat = mode.getFirstTurnSeat(assignments);
    room.engine = null;
    room.recordSaved = false;
    room.status = 'drafting';
    room.draftAssignments = assignments;
    room.draft = new HeroDraftService({
      roomId: room.roomId,
      modeId: room.modeId,
      draftMode: room.draftMode,
      seats: room.seats.map((s) => ({ seatIndex: s.seatIndex, name: s.name, isAI: s.isAI })),
      assignments,
      firstTurnSeat,
      availableHeroes,
      toHeroDetail: (h) => this.toHeroDetail(h),
    });
    this.broadcastRoomState(room);
    this.broadcastDraftState(room);
  }

  private startMatchFromDraft(room: GameRoom): void {
    if (!room.draft) return;
    const mode = this.modeRegistry.get(room.modeId)!;
    const { selections, unpickedHeroes } = room.draft.finalize();

    room.status = 'playing';
    room.startedAt = new Date().toISOString();
    room.recordSaved = false;
    room.engine = new GameEngine({
      roomId: room.roomId,
      mode,
      skillRegistry: this.skillRegistry,
      presetAssignments: room.draftAssignments ?? undefined,
      unpickedHeroes,
      enableMulligan: true,
      enableBlindDelay: true,
      seats: room.seats.map((s) => ({
        seatIndex: s.seatIndex,
        name: s.name,
        isAI: s.isAI,
        connected: s.connected,
        hero: selections.get(s.seatIndex)!,
      })),
    });

    this.broadcastRoomState(room);
    this.onEngineUpdated(room);
  }

  private onEngineUpdated(room: GameRoom): void {
    if (!room.engine) return;
    if (room.engine.phase === 'game_over') {
      room.status = 'finished';
      this.saveRecordIfNeeded(room);
      this.broadcastRoomState(room);
    }
    this.broadcastGameState(room);
    this.scheduleAiIfNeeded(room);
  }

  private scheduleAiIfNeeded(room: GameRoom): void {
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
    const engine = room.engine;
    if (!engine || engine.phase === 'game_over') return;

    const randomBlindMs = () => 950 + Math.floor(Math.random() * 500);

    // 防时间泄密盲等窗口：与 AI 响应使用完全相同的随机耗时区间
    if (engine.pendingRequest?.type === 'blind_wait') {
      const reqId = engine.pendingRequest.id;
      room.aiTimer = setTimeout(() => {
        room.aiTimer = null;
        if (!room.engine || room.engine.phase === 'game_over') return;
        if (room.engine.resolveBlindWait(reqId)) {
          this.onEngineUpdated(room);
        }
      }, randomBlindMs());
      return;
    }

    const actingSeat = engine.pendingRequest
      ? engine.pendingRequest.targetSeat
      : engine.phase === 'play'
        ? engine.currentSeat
        : null;
    if (actingSeat === null) return;

    const seat = room.seats[actingSeat];
    if (!seat || !seat.isAI) return;

    const isSecretResponse =
      engine.pendingRequest &&
      (engine.pendingRequest.type === 'ask_wuxie' ||
        engine.pendingRequest.type === 'ask_dodge' ||
        engine.pendingRequest.type === 'ask_strike' ||
        engine.pendingRequest.type === 'ask_peach');
    const delay = isSecretResponse ? randomBlindMs() : this.aiDelayMs;

    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      if (!room.engine || room.engine.phase === 'game_over') return;
      const action = decideBotAction(room.engine, actingSeat);
      if (!action) return;
      room.engine.handleAction(actingSeat, action);
      this.onEngineUpdated(room);
    }, delay);
  }

  private saveRecordIfNeeded(room: GameRoom): void {
    if (!room.engine || room.recordSaved) return;
    room.recordSaved = true;
    const engine = room.engine;
    void this.matchRepo.save({
      id: `${room.roomId}_${Date.now()}`,
      roomId: room.roomId,
      modeId: room.modeId,
      turns: engine.turnNumber,
      winnerSeats: [...engine.winnerSeats],
      finishedAt: new Date().toISOString(),
      players: engine.players.map((p) => ({
        seatIndex: p.seatIndex,
        name: p.name,
        isAI: p.isAI,
        heroId: p.hero.id,
        heroName: p.hero.name,
        role: p.role,
        alive: p.alive,
      })),
    });
  }

  private broadcastRoomState(room: GameRoom): void {
    for (const seat of room.seats) {
      if (!seat.client) continue;
      const view: RoomStateView = {
        roomId: room.roomId,
        modeId: room.modeId,
        draftMode: room.draftMode,
        status: room.status,
        maxPlayers: room.maxPlayers,
        seats: room.seats.map((s) => ({
          seatIndex: s.seatIndex,
          name: s.name,
          isAI: s.isAI,
          connected: s.connected,
        })),
        viewerSeat: seat.seatIndex,
        hostSeat: room.hostSeat,
      };
      seat.client.send({ type: 'ROOM_STATE', room: view });
    }
  }

  private broadcastDraftState(room: GameRoom): void {
    if (!room.draft) return;
    for (const seat of room.seats) {
      if (!seat.client) continue;
      seat.client.send({
        type: 'DRAFT_STATE',
        draft: room.draft.getViewForSeat(seat.seatIndex),
      });
    }
  }

  private broadcastGameState(room: GameRoom): void {
    if (!room.engine) return;
    for (const seat of room.seats) {
      if (!seat.client) continue;
      seat.client.send({
        type: 'GAME_STATE',
        game: room.engine.getViewForSeat(seat.seatIndex),
      });
    }
  }
}
