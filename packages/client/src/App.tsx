import React, { useEffect, useRef, useState } from 'react';
import type {
  ClientAction,
  ClientGameView,
  DraftMode,
  DraftStateView,
  GameModeId,
  HeroDetailView,
  ModeMetadata,
  RoomStateView,
} from '@sgs/shared';
import { HeroCatalogModal } from './components/HeroCatalogModal.js';
import { GameWsClient, type ConnectionState } from './net/wsClient.js';
import { DraftPage } from './pages/DraftPage.js';
import { GamePage } from './pages/GamePage.js';
import { LobbyPage } from './pages/LobbyPage.js';
import { WaitingRoomPage } from './pages/WaitingRoomPage.js';

export const App: React.FC = () => {
  const clientRef = useRef<GameWsClient | null>(null);
  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [modes, setModes] = useState<ModeMetadata[]>([]);
  const [heroes, setHeroes] = useState<HeroDetailView[]>([]);
  const [room, setRoom] = useState<RoomStateView | null>(null);
  const [draft, setDraft] = useState<DraftStateView | null>(null);
  const [game, setGame] = useState<ClientGameView | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const client = new GameWsClient(
      (msg) => {
        if (msg.type === 'WELCOME') {
          setModes(msg.modes);
          setHeroes(msg.heroes);
        } else if (msg.type === 'ROOM_STATE') {
          setRoom(msg.room);
          if (msg.room.status === 'waiting') {
            setDraft(null);
            setGame(null);
          }
        } else if (msg.type === 'DRAFT_STATE') {
          setDraft(msg.draft);
          setGame(null);
        } else if (msg.type === 'GAME_STATE') {
          setGame(msg.game);
        } else if (msg.type === 'ERROR') {
          setErrorMsg(msg.message);
          setTimeout(() => setErrorMsg((cur) => (cur === msg.message ? null : cur)), 3200);
        }
      },
      (status) => setConnState(status),
    );
    clientRef.current = client;
    client.connect();
    return () => client.close();
  }, []);

  const handleLeave = () => {
    setRoom(null);
    setDraft(null);
    setGame(null);
    clientRef.current?.close();
    clientRef.current?.connect();
  };

  const sendAction = (action: ClientAction) => {
    clientRef.current?.send({ type: 'GAME_ACTION', action });
  };

  return (
    <>
      {errorMsg && <div className="toast-error">{errorMsg}</div>}

      {game ? (
        <GamePage
          game={game}
          onAction={sendAction}
          onRestart={() => clientRef.current?.send({ type: 'RESTART_ROOM' })}
          onOpenCatalog={() => setCatalogOpen(true)}
          onLeave={handleLeave}
        />
      ) : draft ? (
        <DraftPage
          draft={draft}
          onReroll={(slotIndex) => clientRef.current?.send({ type: 'DRAFT_REROLL', slotIndex })}
          onSelectHero={(heroId) => clientRef.current?.send({ type: 'DRAFT_SELECT', heroId })}
          onLeave={handleLeave}
        />
      ) : room && room.status === 'waiting' ? (
        <WaitingRoomPage
          room={room}
          onStartDraft={(fillWithAI) =>
            clientRef.current?.send({ type: 'START_DRAFT', fillWithAI })
          }
          onLeave={handleLeave}
        />
      ) : (
        <LobbyPage
          connectionState={connState}
          modes={modes}
          heroCount={heroes.length}
          onCreateRoom={(params: {
            playerName: string;
            modeId: GameModeId;
            draftMode: DraftMode;
            vsAI: boolean;
          }) => clientRef.current?.send({ type: 'CREATE_ROOM', ...params })}
          onJoinRoom={(roomId, playerName) =>
            clientRef.current?.send({ type: 'JOIN_ROOM', roomId, playerName })
          }
          onOpenCatalog={() => setCatalogOpen(true)}
        />
      )}

      {catalogOpen && (
        <HeroCatalogModal heroes={heroes} onClose={() => setCatalogOpen(false)} />
      )}
    </>
  );
};
