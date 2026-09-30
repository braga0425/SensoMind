// processo principal do Electron: sobe um servidor estático local (serve dist/) e usa uma única
// janela maximizada, mostra a splash (do logo do grupo CERES, onde faço parte) enquanto o servidor sobe e depois navega
// essa mesma janela para o app; nunca abre uma segunda janela.
// tudo como um app de desktop de verdade, sem depender do navegador instalado no computador.
const { app, BrowserWindow, session } = require('electron');
const { createServer } = require('node:http');
const { readFile, stat } = require('node:fs/promises');
const { extname, join, normalize } = require('node:path');

const PORT = 4173;
const SPLASH_MIN_MS = 2000;

const APP_ROOT = app.isPackaged ? app.getAppPath() : join(__dirname, '..');
const DIST_DIR = normalize(join(APP_ROOT, 'dist'));
const LOGO_PATH = join(APP_ROOT, 'images', '2.png');
const ICON_PATH = join(APP_ROOT, 'build', 'icon.ico');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
  '.map': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let filePath = normalize(join(DIST_DIR, decodeURIComponent(url.pathname)));

      if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      try {
        const info = await stat(filePath);
        if (info.isDirectory()) filePath = join(filePath, 'index.html');
      } catch {
        if (!extname(filePath)) filePath = join(DIST_DIR, 'index.html');
      }

      const data = await readFile(filePath);
      res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Não encontrado');
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function buildSplashHtml() {
  const logoBuffer = await readFile(LOGO_PATH);
  const logoDataUri = `data:image/png;base64,${logoBuffer.toString('base64')}`;

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        height: 100%;
        background: #04070d;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      img {
        width: min(32vw, 460px);
        animation: fade-in 0.6s ease-out;
      }
      @keyframes fade-in {
        from { opacity: 0; transform: scale(0.96); }
        to { opacity: 1; transform: scale(1); }
      }
    </style>
  </head>
  <body>
    <img src="${logoDataUri}" alt="SensoMind" />
  </body>
</html>`;
}

async function main() {
  // concede automaticamente permissão de câmera/microfone: é um app desktop local, sem
  // janela de navegador para mostrar o prompt de permissão padrão
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media');

  const win = new BrowserWindow({
    show: false,
    backgroundColor: '#04070d',
    icon: ICON_PATH,
    title: 'SensoMind — Análise de Expressões e Comportamento Alimentar',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.maximize();
  win.once('ready-to-show', () => win.show());

  const splashStartedAt = Date.now();
  const splashHtml = await buildSplashHtml();
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(splashHtml)}`);

  await startServer();
  const elapsed = Date.now() - splashStartedAt;
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, SPLASH_MIN_MS - elapsed)));

  await win.loadURL(`http://127.0.0.1:${PORT}/`);
}

app.whenReady().then(main);

app.on('window-all-closed', () => {
  app.quit();
});
