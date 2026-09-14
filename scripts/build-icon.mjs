// gera build/icon.ico (multi-resolução, entradas PNG) a partir de public/favicon.svg, para usar
// como ícone do executável Electron. Roda no empacotamento (npm run package:win); o .ico gerado
// não é versionado.
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SVG_PATH = join(ROOT, 'public', 'favicon.svg');
const BUILD_DIR = join(ROOT, 'build');
const ICO_PATH = join(BUILD_DIR, 'icon.ico');

const SIZES = [16, 24, 32, 48, 64, 128, 256];

function iconDirEntry(size, dataLength, offset) {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size === 256 ? 0 : size, 0); // largura (0 = 256)
  entry.writeUInt8(size === 256 ? 0 : size, 1); // altura (0 = 256)
  entry.writeUInt8(0, 2); // sem paleta
  entry.writeUInt8(0, 3); // reservado
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bits por pixel
  entry.writeUInt32LE(dataLength, 8); // tamanho dos dados PNG
  entry.writeUInt32LE(offset, 12); // offset a partir do início do arquivo
  return entry;
}

if (!existsSync(SVG_PATH)) {
  throw new Error(`favicon não encontrado em ${SVG_PATH}`);
}

const svg = readFileSync(SVG_PATH);
const pngs = await Promise.all(
  SIZES.map((size) => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer()),
);

const dirHeader = Buffer.alloc(6);
dirHeader.writeUInt16LE(0, 0); // reservado
dirHeader.writeUInt16LE(1, 2); // tipo: ícone
dirHeader.writeUInt16LE(SIZES.length, 4); // número de imagens

let offset = dirHeader.length + 16 * SIZES.length;
const dirEntries = pngs.map((png, i) => {
  const entry = iconDirEntry(SIZES[i], png.length, offset);
  offset += png.length;
  return entry;
});

mkdirSync(BUILD_DIR, { recursive: true });
writeFileSync(ICO_PATH, Buffer.concat([dirHeader, ...dirEntries, ...pngs]));
console.log(`ícone gerado em ${ICO_PATH}`);
