// monta um pacote portátil do SensoMind para Windows: build de produção + runtime
// node.js empacotado (não exige nada pré-instalado na máquina de destino) +
// atalho .bat que sobe o servidor local e abre o navegador padrão
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NODE_VERSION = '22.23.2';
const NODE_ZIP_NAME = `node-v${NODE_VERSION}-win-x64.zip`;
const NODE_ZIP_URL = `https://nodejs.org/dist/v${NODE_VERSION}/${NODE_ZIP_NAME}`;
const CACHE_DIR = join(ROOT, '.cache');
const RELEASE_DIR = join(ROOT, 'release');
const APP_NAME = 'SensoMind-win';
const OUT_DIR = join(RELEASE_DIR, APP_NAME);

console.log('1/4 — build de produção (npm run build)...');
execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

console.log('2/4 — runtime portátil do Node.js...');
mkdirSync(CACHE_DIR, { recursive: true });
const zipPath = join(CACHE_DIR, NODE_ZIP_NAME);
if (!existsSync(zipPath)) {
  execSync(`curl -sSL -o "${zipPath}" "${NODE_ZIP_URL}"`, { stdio: 'inherit' });
}
const extractDir = join(CACHE_DIR, `node-v${NODE_VERSION}-win-x64`);
if (!existsSync(extractDir)) {
  execSync(`unzip -o -q "${zipPath}" -d "${CACHE_DIR}"`, { stdio: 'inherit' });
}

console.log('3/4 — montando pacote...');
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(join(OUT_DIR, 'node'), { recursive: true });
cpSync(join(ROOT, 'dist'), join(OUT_DIR, 'app'), { recursive: true });
cpSync(join(extractDir, 'node.exe'), join(OUT_DIR, 'node', 'node.exe'));
cpSync(join(extractDir, 'LICENSE'), join(OUT_DIR, 'node', 'LICENSE'));
cpSync(join(ROOT, 'scripts', 'desktop-server.mjs'), join(OUT_DIR, 'server.mjs'));

writeFileSync(
  join(OUT_DIR, 'Iniciar SensoMind.bat'),
  [
    '@echo off',
    'cd /d "%~dp0"',
    'echo Iniciando SensoMind...',
    'start "SensoMind - servidor local (feche esta janela para encerrar)" cmd /k ""%~dp0node\\node.exe" "%~dp0server.mjs""',
    'timeout /t 2 /nobreak >nul',
    'start "" "http://localhost:4173"',
    '',
  ].join('\r\n'),
);

writeFileSync(
  join(OUT_DIR, 'LEIA-ME.txt'),
  [
    'SensoMind — Facial Emotion Recognition for Food',
    '',
    'Como usar:',
    '1. Dê duplo clique em "Iniciar SensoMind.bat".',
    '2. Uma janela preta vai abrir (é o servidor local) e o navegador padrão',
    '   deve abrir sozinho em http://localhost:4173 — se não abrir, acesse esse',
    '   endereço manualmente no navegador.',
    '3. Quando o navegador pedir permissão da câmera, clique em "Permitir".',
    '4. Para encerrar, feche a janela preta do servidor.',
    '',
    'Não é preciso instalar nada — o Node.js necessário já vem dentro da pasta "node".',
    '',
    'Privacidade: toda a análise roda localmente nesse computador. Nenhuma imagem',
    'ou dado é enviado para a internet. O servidor só aceita conexões da própria',
    'máquina (não fica acessível para outros computadores na rede).',
    '',
    'Recomendado usar Chrome ou Edge (atualizados) para melhor desempenho.',
    '',
  ].join('\r\n'),
);

console.log('4/4 — pronto.');
console.log(`Pacote em: ${OUT_DIR}`);
console.log('Compacte essa pasta em .zip para enviar a outra pessoa.');
