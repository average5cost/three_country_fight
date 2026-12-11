import React, { useState } from 'react';
import {
  DRAFT_MODE_META,
  type DraftMode,
  type GameModeId,
  type ModeMetadata,
} from '@sgs/shared';
import type { ConnectionState } from '../net/wsClient.js';

interface LobbyPageProps {
  connectionState: ConnectionState;
  modes: ModeMetadata[];
  heroCount: number;
  onCreateRoom: (params: {
    playerName: string;
    modeId: GameModeId;
    draftMode: DraftMode;
    vsAI: boolean;
  }) => void;
  onJoinRoom: (roomId: string, playerName: string) => void;
  onOpenCatalog: () => void;
}

const DRAFT_MODES: DraftMode[] = ['random_5', 'random_7', 'free_pick'];

export const LobbyPage: React.FC<LobbyPageProps> = ({
  connectionState,
  modes,
  heroCount,
  onCreateRoom,
  onJoinRoom,
  onOpenCatalog,
}) => {
  const [playerName, setPlayerName] = useState('玩家1');
  const [modeId, setModeId] = useState<GameModeId>('duel_1v1');
  const [draftMode, setDraftMode] = useState<DraftMode>('random_5');
  const [joinCode, setJoinCode] = useState('');

  const connected = connectionState === 'connected';

  return (
    <div className="page-container">
      <header className="hero-header">
        <div>
          <h1 className="title-serif">三国杀 · 极简版</h1>
          <p className="subtitle">
            全 {heroCount} 名武将（标 / 界 / 风火林山阴雷 / 一将 / SP）· 开放 1v1 / 2v2 / 5人 / 8人军八 · 支持人机与宿舍局域网联机
          </p>
        </div>
        <div className="row-wrap">
          <span
            className="badge"
            style={{
              background: connected ? '#215442' : '#5b2321',
              color: connected ? '#9ff0ce' : '#ffd1ce',
            }}
          >
            {connected ? '服务已连接' : '连接服务器中...'}
          </span>
          <button type="button" className="btn" onClick={onOpenCatalog}>
            武将图鉴
          </button>
        </div>
      </header>

      <section className="panel">
        <h2 className="panel-title">1. 你的昵称</h2>
        <input
          className="text-input"
          value={playerName}
          maxLength={12}
          onChange={(e) => setPlayerName(e.target.value)}
          placeholder="输入昵称"
        />
      </section>

      <section className="panel">
        <h2 className="panel-title">2. 选择游戏模式</h2>
        <div className="option-grid">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={!m.implemented}
              className={`option-card ${modeId === m.id ? 'active' : ''} ${!m.implemented ? 'disabled' : ''}`}
              onClick={() => m.implemented && setModeId(m.id)}
            >
              <div className="seat-header">
                <strong>{m.name}</strong>
                <span className="badge" style={{ background: m.implemented ? '#2d6a54' : '#3a4644', color: '#fff' }}>
                  {m.implemented ? `${m.playerCount}人开放` : '已预留'}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>{m.desc}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title">3. 选择选将方式</h2>
        <div className="option-grid">
          {DRAFT_MODES.map((dm) => {
            const meta = DRAFT_MODE_META[dm];
            return (
              <button
                key={dm}
                type="button"
                className={`option-card ${draftMode === dm ? 'active' : ''}`}
                onClick={() => setDraftMode(dm)}
              >
                <strong style={{ color: 'var(--gold-bright)' }}>{meta.name}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                  {meta.desc}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title">4. 开始对局</h2>
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!connected}
              onClick={() => onCreateRoom({ playerName, modeId, draftMode, vsAI: true })}
            >
              单人开局（对战人机）
            </button>
            <button
              type="button"
              className="btn"
              disabled={!connected}
              onClick={() => onCreateRoom({ playerName, modeId, draftMode, vsAI: false })}
            >
              创建宿舍联机房
            </button>
          </div>
          <div className="row-wrap">
            <input
              className="text-input"
              style={{ width: 130, textTransform: 'uppercase' }}
              value={joinCode}
              maxLength={6}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="输入房间号"
            />
            <button
              type="button"
              className="btn"
              disabled={!connected || joinCode.trim().length < 3}
              onClick={() => onJoinRoom(joinCode.trim(), playerName)}
            >
              加入房间
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
