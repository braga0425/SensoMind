// gera o release Windows: build de produção + app Electron (janela nativa própria, sem depender
// do navegador instalado) empacotado num único .exe portátil (electron-builder, target NSIS
// "portable", daí a pessoa que recebe só dá duplo clique, nada é instalado)
// nunca sobrescreve um arquivo já existente em releases/
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RELEASES_DIR = join(ROOT, 'releases');
const BUILD_OUT_DIR = join(ROOT, '.build-electron');

const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));

console.log('1/4 — build de produção (npm run build)...');
execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

console.log('2/4 — gerando ícone (build/icon.ico)...');
execSync('node scripts/build-icon.mjs', { cwd: ROOT, stdio: 'inherit' });

console.log('3/4 — empacotando app Electron (electron-builder)...');
execSync('npx electron-builder --win portable', { cwd: ROOT, stdio: 'inherit' });

console.log('4/4 — copiando para releases/ (sem sobrescrever arquivos existentes)...');
mkdirSync(RELEASES_DIR, { recursive: true });
const builtExe = readdirSync(BUILD_OUT_DIR).find((f) => f.endsWith('.exe'));
if (!builtExe) throw new Error(`nenhum .exe encontrado em ${BUILD_OUT_DIR}`);

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
let outName = `SensoMind-${version}.exe`;
if (existsSync(join(RELEASES_DIR, outName))) {
  outName = `SensoMind-${version}-${stamp}.exe`;
}
const outPath = join(RELEASES_DIR, outName);
copyFileSync(join(BUILD_OUT_DIR, builtExe), outPath);

console.log('pronto.');
console.log(`Release: ${outPath}`);
console.log(
  'Basta enviar esse único .exe — quem recebe só precisa dar duplo clique (sem instalar nada, sem navegador).',
);
