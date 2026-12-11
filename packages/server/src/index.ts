import { spawn } from 'node:child_process';
import os from 'node:os';
import { InMemoryMatchRecordRepository } from './repositories/inMemoryMatchRecordRepository.js';
import { StaticHeroRepository } from './repositories/staticHeroRepository.js';
import { createGameServer } from './server/httpWsServer.js';
import { RoomManager } from './server/roomManager.js';

const BASE_PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const IS_PORTABLE = process.env.SGS_PORTABLE === '1';

const heroRepo = new StaticHeroRepository();
const matchRepo = new InMemoryMatchRecordRepository();
const roomManager = new RoomManager({ heroRepo, matchRepo });
const { httpServer } = createGameServer(roomManager);

function getLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const result: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const info of entries ?? []) {
      if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
        result.push(info.address);
      }
    }
  }
  return result;
}

function openBrowser(url: string): void {
  if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  }
}

function listenWithFallback(port: number, retriesLeft: number): void {
  httpServer.once('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && retriesLeft > 0) {
      listenWithFallback(port + 1, retriesLeft - 1);
      return;
    }
    console.error('服务启动失败：', err.message);
    process.exit(1);
  });

  httpServer.listen(port, HOST, () => {
    const localUrl = `http://127.0.0.1:${port}`;
    const lans = getLanIpv4Addresses();
    console.log('===============================================');
    console.log('  三国杀 · 极简版 (75 名武将) 服务已启动');
    console.log(`  本机游戏地址：${localUrl}`);
    if (lans.length > 0) {
      if (!IS_PORTABLE) {
        console.log(`  宿舍局域网前端（开发模式）：http://${lans[0]}:5173`);
      }
      console.log(`  宿舍局域网联机地址：http://${lans[0]}:${port}`);
    }
    if (IS_PORTABLE) {
      console.log('  提示：请保持本窗口开启；关闭窗口即退出服务。');
    }
    console.log('===============================================');
    if (process.env.AUTO_OPEN_BROWSER === '1') {
      openBrowser(localUrl);
    }
  });
}

listenWithFallback(BASE_PORT, 10);
