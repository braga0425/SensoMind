// servidor estático mínimo (sem dependências) para rodar o build de produção do
// SensoMind como um "app desktop": serve a pasta app/ em http://localhost e é
// executado pelo runtime portátil do Node.js empacotado junto (ver package-windows.mjs)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 4173;
const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), 'app'));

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

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let filePath = normalize(join(ROOT, decodeURIComponent(url.pathname)));

    // nunca serve nada fora da pasta app/
    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    try {
      const info = await stat(filePath);
      if (info.isDirectory()) filePath = join(filePath, 'index.html');
    } catch {
      // rota do app (sem extensão) -> cai para index.html; asset ausente -> 404 adiante
      if (!extname(filePath)) filePath = join(ROOT, 'index.html');
    }

    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Não encontrado');
  }
});

// 127.0.0.1 apenas, não fica acessível para outros computadores na rede
server.listen(PORT, '127.0.0.1', () => {
  console.log(`SensoMind rodando em http://localhost:${PORT}`);
  console.log('Feche esta janela para encerrar o servidor.');
});
