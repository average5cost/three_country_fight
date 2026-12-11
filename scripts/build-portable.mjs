import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE_ROOT = path.join(ROOT, 'release');
const OUT_DIR = path.join(RELEASE_ROOT, 'sanguosha-win-x64');
const ZIP_PATH = path.join(RELEASE_ROOT, 'sanguosha-win-x64.zip');

if (process.platform !== 'win32') {
  console.error('便携包脚本需要在 Windows 环境（或 GitHub Actions windows-latest）下运行以打包 node.exe。');
  process.exit(1);
}

console.log('[1/5] 构建前端静态资源...');
execSync('npm run build -w @sgs/client', { cwd: ROOT, stdio: 'inherit' });

console.log('[2/5] 清理并准备输出目录...');
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.rmSync(ZIP_PATH, { force: true });
fs.mkdirSync(path.join(OUT_DIR, 'runtime'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, 'app', 'public'), { recursive: true });

console.log('[3/5] 打包后端单文件 server.cjs...');
await esbuild.build({
  entryPoints: [path.join(ROOT, 'packages/server/src/index.ts')],
  outfile: path.join(OUT_DIR, 'app/server.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  logLevel: 'info',
});

console.log('[4/5] 复制前端产物、便携 Node 运行时与启动脚本...');
fs.cpSync(path.join(ROOT, 'packages/client/dist'), path.join(OUT_DIR, 'app/public'), {
  recursive: true,
});
fs.copyFileSync(process.execPath, path.join(OUT_DIR, 'runtime/node.exe'));

const batContent = [
  '@echo off',
  'chcp 65001 >nul',
  'title 三国杀 · 极简版',
  'setlocal',
  'set "ROOT=%~dp0"',
  'set "SGS_PORTABLE=1"',
  'set "AUTO_OPEN_BROWSER=1"',
  'set "CLIENT_DIST_DIR=%ROOT%app\\public"',
  '"%ROOT%runtime\\node.exe" "%ROOT%app\\server.cjs"',
  'echo.',
  'echo 游戏服务已停止，按任意键关闭此窗口...',
  'pause >nul',
  '',
].join('\r\n');
fs.writeFileSync(path.join(OUT_DIR, '双击开始游戏.bat'), batContent, 'utf-8');

const guideText = [
  '========================================',
  '      三国杀 · 极简版（免安装便携版）',
  '========================================',
  '',
  '【无需安装 Node.js，解压后直接开玩】',
  '',
  '一、单人游玩 / 做房主开房：',
  '1. 先将整个压缩包完整解压到任意文件夹（请勿直接在压缩软件里双击）。',
  '2. 双击运行「双击开始游戏.bat」。',
  '3. 系统会自动打开浏览器进入游戏大厅；黑色命令窗口请保持开启，关闭即结束服务。',
  '',
  '二、宿舍局域网联机（其他舍友免下载！）：',
  '1. 只需房主一人双击运行，如果 Windows 弹出防火墙提示，请勾选「专用网络」并点击「允许访问」。',
  '2. 查看黑色窗口中显示的「宿舍局域网联机地址」（例如 http://192.168.x.x:3001）。',
  '3. 同一 Wi-Fi 下的其他同学直接用电脑/手机浏览器打开该地址，输入 4 位房间号即可加入。',
  '4. 人数不足时，房主点击「用人机补齐并开始选将」即可开战。',
  '',
].join('\r\n');
fs.writeFileSync(path.join(OUT_DIR, '使用说明.txt'), `\uFEFF${guideText}`, 'utf-8');

console.log('[5/5] 压缩生成 sanguosha-win-x64.zip...');
execFileSync(
  'powershell.exe',
  [
    '-NoProfile',
    '-Command',
    `Compress-Archive -Path '${OUT_DIR}' -DestinationPath '${ZIP_PATH}' -Force`,
  ],
  { stdio: 'inherit' },
);

const sizeMb = (fs.statSync(ZIP_PATH).size / (1024 * 1024)).toFixed(2);
console.log(`\n完成！便携包已生成：${ZIP_PATH}（${sizeMb} MB）`);
