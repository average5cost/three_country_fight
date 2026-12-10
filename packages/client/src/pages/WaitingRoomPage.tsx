import React from 'react';
import { DRAFT_MODE_META, type RoomStateView } from '@sgs/shared';

interface WaitingRoomPageProps {
  room: RoomStateView;
  onStartDraft: (fillWithAI?: boolean) => void;
  onLeave: () => void;
}

export const WaitingRoomPage: React.FC<WaitingRoomPageProps> = ({
  room,
  onStartDraft,
  onLeave,
}) => {
  const isHost = room.viewerSeat === room.hostSeat;
  const isFull = room.seats.length >= room.maxPlayers;

  return (
    <div className="page-container">
      <header className="hero-header">
        <div>
          <h1 className="title-serif">宿舍联机房间</h1>
          <p className="subtitle">
            把房间号告诉同局域网的舍友，让对方打开同一网址并输入房间号即可加入
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onLeave}>
          返回大厅
        </button>
      </header>

      <section className="panel" style={{ textAlign: 'center' }}>
        <div style={{ color: 'var(--text-muted)', marginBottom: 8 }}>房间号</div>
        <div className="room-code-box">{room.roomId}</div>
        <div style={{ marginTop: 10, color: 'var(--text-muted)', fontSize: 13 }}>
          选将方式：{DRAFT_MODE_META[room.draftMode].name} · 人数：{room.seats.length}/{room.maxPlayers}
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title">已加入座位</h2>
        <div className="option-grid">
          {room.seats.map((s) => (
            <div key={s.seatIndex} className="hero-card">
              <div className="seat-header">
                <strong>
                  {s.seatIndex + 1} 号位：{s.name}
                </strong>
                <span className="badge" style={{ background: '#215442', color: '#9ff0ce' }}>
                  {s.seatIndex === room.hostSeat ? '房主' : '已就绪'}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="row-wrap" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
          {isHost ? (
            <>
              {!isFull && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => onStartDraft(true)}
                >
                  用人机补齐并开始选将（补 {room.maxPlayers - room.seats.length} 名 AI）
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isFull}
                onClick={() => onStartDraft(false)}
              >
                {isFull ? '人数已满，开始选将' : `等待玩家加入（${room.seats.length}/${room.maxPlayers}）`}
              </button>
            </>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>已加入房间，等待房主开始选将...</span>
          )}
        </div>
      </section>
    </div>
  );
};
