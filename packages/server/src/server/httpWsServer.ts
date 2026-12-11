import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ClientMessage, ServerMessage } from '@sgs/shared';
import { WebSocketServer, type WebSocket } from 'ws';
import { RoomManager } from './roomManager.js';
import type { ClientSession } from './roomTypes.js';

const CLIENT_DIST_DIR = process.env.CLIENT_DIST_DIR
  ? path.resolve(process.env.CLIENT_DIST_DIR)
  : import.meta.url
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/dist')
    : path.resolve(process.cwd(), 'app/public');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res: http.ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(data));
}

function tryServeStatic(reqUrl: string, res: http.ServerResponse): boolean {
  if (!fs.existsSync(CLIENT_DIST_DIR)) return false;
  const cleanPath = reqUrl.split('?')[0];
  const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const fullPath = path.resolve(CLIENT_DIST_DIR, rel);
  if (!fullPath.startsWith(CLIENT_DIST_DIR)) return false;

  const target = fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()
    ? fullPath
    : path.join(CLIENT_DIST_DIR, 'index.html');
  if (!fs.existsSync(target)) return false;

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
  return true;
}

export function createGameServer(roomManager: RoomManager): {
  httpServer: http.Server;
  wss: WebSocketServer;
} {
  const httpServer = http.createServer((req, res) => {
    void handleHttpRequest(req, res, roomManager);
  });

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  let nextClientId = 1;

  wss.on('connection', (ws: WebSocket) => {
    const session: ClientSession = {
      id: `ws_${nextClientId++}`,
      roomId: null,
      seatIndex: null,
      send: (msg: ServerMessage) => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify(msg));
        }
      },
    };

    void roomManager.sendWelcome(session);

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString('utf-8')) as ClientMessage;
        void roomManager.handleMessage(session, parsed);
      } catch {
        session.send({ type: 'ERROR', message: '消息格式无效' });
      }
    });

    ws.on('close', () => {
      roomManager.handleDisconnect(session);
    });
  });

  return { httpServer, wss };
}

async function handleHttpRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  roomManager: RoomManager,
): Promise<void> {
  const url = req.url ?? '/';
  if (req.method === 'GET' && url === '/api/health') {
    sendJson(res, 200, { ok: true, service: 'sgs-mini-server', version: '0.1.0' });
    return;
  }
  if (req.method === 'GET' && url === '/api/modes') {
    sendJson(res, 200, { modes: roomManager.modeRegistry.listMetadata() });
    return;
  }
  if (req.method === 'GET' && url === '/api/heroes') {
    sendJson(res, 200, { heroes: await roomManager.getAllHeroDetails() });
    return;
  }
  if (req.method === 'GET' && url === '/api/rooms') {
    sendJson(res, 200, { rooms: roomManager.listPublicRooms() });
    return;
  }
  if (req.method === 'GET' && url === '/api/records') {
    sendJson(res, 200, { records: await roomManager.matchRepo.listRecent(20) });
    return;
  }

  if (req.method === 'GET' && tryServeStatic(url, res)) {
    return;
  }

  sendJson(res, 404, { error: '未找到请求的资源' });
}
