import os from 'node:os';
import { InMemoryMatchRecordRepository } from './repositories/inMemoryMatchRecordRepository.js';
import { StaticHeroRepository } from './repositories/staticHeroRepository.js';
import { createGameServer } from './server/httpWsServer.js';
import { RoomManager } from './server/roomManager.js';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';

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

httpServer.listen(PORT, HOST, () => {
  console.log('===============================================');
  console.log('  三国杀极简版 v0.1 后端规则服务已启动');
  console.log(`  本机后端地址：http://127.0.0.1:${PORT}`);
  const lans = getLanIpv4Addresses();
  if (lans.length > 0) {
    console.log(`  宿舍局域网前端（开发模式）：http://${lans[0]}:5173`);
    console.log(`  宿舍局域网直连（打包模式）：http://${lans[0]}:${PORT}`);
  }
  console.log('===============================================');
});
