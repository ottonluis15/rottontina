// Gera ícones PNG/ICO (PWA, Desktop Windows/Linux/Mac) e ícones + splash do Android
// Script offline em Node.js puro (sem dependências externas).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const BG = [0x19, 0x19, 0x19, 0xff]; // #191919
const ACCENT = [0x7c, 0x6a, 0xf7, 0xff]; // #7c6af7
const ACCENT_DARK = [0x58, 0x47, 0xc7, 0xff];
const FG = [0xf0, 0xef, 0xed, 0xff]; // #f0efed
const TRANSPARENT = [0x00, 0x00, 0x00, 0x00];

// Tabela CRC32 para chunks PNG
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filtro None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (let i = 0; i < count; i++) {
    const size = sizes[i];
    const png = pngBuffers[i];
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers]);
}

function insideRoundedRect(x, y, rx, ry, rw, rh, radius) {
  if (x < rx || x >= rx + rw || y < ry || y >= ry + rh) return false;
  const cx = Math.max(rx + radius, Math.min(x, rx + rw - radius));
  const cy = Math.max(ry + radius, Math.min(y, ry + rh - radius));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

/** Verifica se um ponto normalizado [0..1, 0..1] pertence ao monograma geométrico "RT" */
function isInMonogramRT(nx, ny) {
  const stroke = 0.085;
  // Letra R (lado esquerdo: x em 0.21..0.49, y em 0.28..0.72)
  const rLeft = nx >= 0.21 && nx <= 0.21 + stroke && ny >= 0.28 && ny <= 0.72;
  const rTop = nx >= 0.21 && nx <= 0.45 && ny >= 0.28 && ny <= 0.28 + stroke;
  const rMid = nx >= 0.21 && nx <= 0.45 && ny >= 0.48 && ny <= 0.48 + stroke;
  const rRightBowl = nx >= 0.41 && nx <= 0.41 + stroke && ny >= 0.28 && ny <= 0.48 + stroke;
  // Perna diagonal do R
  const legProgress = (ny - 0.51) / (0.72 - 0.51);
  const legCenterX = 0.34 + legProgress * 0.14;
  const rLeg =
    ny >= 0.51 && ny <= 0.72 && Math.abs(nx - legCenterX) <= stroke * 0.58;

  // Letra T (lado direito: x em 0.53..0.80, y em 0.28..0.72)
  const tTop = nx >= 0.53 && nx <= 0.80 && ny >= 0.28 && ny <= 0.28 + stroke;
  const tStem = nx >= 0.625 && nx <= 0.625 + stroke && ny >= 0.28 && ny <= 0.72;

  return rLeft || rTop || rMid || rRightBowl || rLeg || tTop || tStem;
}

/** Renderiza o ícone do Rottontina (quadrado arredondado, circular ou foreground adaptativo) */
function renderIconRgba(size, variant = 'square') {
  const rgba = Buffer.alloc(size * size * 4);
  const pad = variant === 'foreground' ? size * 0.22 : size * 0.06;
  const inner = size - pad * 2;
  const radius = variant === 'round' ? size / 2 : inner * 0.24;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = variant === 'foreground' ? TRANSPARENT : BG;

      if (variant === 'round') {
        const dx = x + 0.5 - size / 2;
        const dy = y + 0.5 - size / 2;
        if (dx * dx + dy * dy > (size / 2) * (size / 2)) {
          color = TRANSPARENT;
        }
      }

      const inTile =
        variant === 'round'
          ? (x + 0.5 - size / 2) ** 2 + (y + 0.5 - size / 2) ** 2 <= (size * 0.44) ** 2
          : insideRoundedRect(x, y, pad, pad, inner, inner, radius);

      if (inTile) {
        const gx = (x - pad) / inner;
        const gy = (y - pad) / inner;
        const t = Math.max(0, Math.min(1, (gx + gy) * 0.5));
        color = [
          Math.round(ACCENT[0] * (1 - t * 0.35) + ACCENT_DARK[0] * (t * 0.35)),
          Math.round(ACCENT[1] * (1 - t * 0.35) + ACCENT_DARK[1] * (t * 0.35)),
          Math.round(ACCENT[2] * (1 - t * 0.35) + ACCENT_DARK[2] * (t * 0.35)),
          0xff,
        ];

        if (isInMonogramRT(gx, gy)) {
          color = FG;
        }
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3];
    }
  }
  return rgba;
}

/** Renderiza splash screen escura (#191919) com o emblema central do Rottontina */
function renderSplashRgba(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  const badgeSize = Math.round(Math.min(width, height) * 0.3);
  const bx = Math.round((width - badgeSize) / 2);
  const by = Math.round((height - badgeSize) / 2);
  const radius = badgeSize * 0.24;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let color = BG;
      if (insideRoundedRect(x, y, bx, by, badgeSize, badgeSize, radius)) {
        const gx = (x - bx) / badgeSize;
        const gy = (y - by) / badgeSize;
        const t = Math.max(0, Math.min(1, (gx + gy) * 0.5));
        color = [
          Math.round(ACCENT[0] * (1 - t * 0.35) + ACCENT_DARK[0] * (t * 0.35)),
          Math.round(ACCENT[1] * (1 - t * 0.35) + ACCENT_DARK[1] * (t * 0.35)),
          Math.round(ACCENT[2] * (1 - t * 0.35) + ACCENT_DARK[2] * (t * 0.35)),
          0xff,
        ];
        if (isInMonogramRT(gx, gy)) {
          color = FG;
        }
      }
      const idx = (y * width + x) * 4;
      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3];
    }
  }
  return rgba;
}

function saveFile(relPath, buffer) {
  const full = resolve(relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, buffer);
}

// 1. PWA + Desktop (PNG e ICO multi-resolução)
const png192 = encodePng(192, 192, renderIconRgba(192, 'square'));
const png512 = encodePng(512, 512, renderIconRgba(512, 'square'));
saveFile('public/icon-192.png', png192);
saveFile('public/icon-512.png', png512);
saveFile('build/icon.png', png512);

const icoSizes = [16, 32, 48, 64, 128, 256];
const icoPngs = icoSizes.map((s) => encodePng(s, s, renderIconRgba(s, 'square')));
saveFile('build/icon.ico', encodeIco(icoPngs, icoSizes));

// 2. Android mipmaps (ícone padrão, redondo e foreground adaptativo)
const mipmaps = [
  { dir: 'mipmap-mdpi', size: 48, fg: 108 },
  { dir: 'mipmap-hdpi', size: 72, fg: 162 },
  { dir: 'mipmap-xhdpi', size: 96, fg: 216 },
  { dir: 'mipmap-xxhdpi', size: 144, fg: 324 },
  { dir: 'mipmap-xxxhdpi', size: 192, fg: 432 },
];

for (const m of mipmaps) {
  const base = `android/app/src/main/res/${m.dir}`;
  saveFile(`${base}/ic_launcher.png`, encodePng(m.size, m.size, renderIconRgba(m.size, 'square')));
  saveFile(
    `${base}/ic_launcher_round.png`,
    encodePng(m.size, m.size, renderIconRgba(m.size, 'round'))
  );
  saveFile(
    `${base}/ic_launcher_foreground.png`,
    encodePng(m.fg, m.fg, renderIconRgba(m.fg, 'foreground'))
  );
}

// 3. Android splash screens (#191919 escuro)
const splashes = [
  { path: 'drawable/splash.png', w: 480, h: 320 },
  { path: 'drawable-port-mdpi/splash.png', w: 320, h: 480 },
  { path: 'drawable-port-hdpi/splash.png', w: 480, h: 800 },
  { path: 'drawable-port-xhdpi/splash.png', w: 720, h: 1280 },
  { path: 'drawable-port-xxhdpi/splash.png', w: 960, h: 1600 },
  { path: 'drawable-port-xxxhdpi/splash.png', w: 1280, h: 1920 },
  { path: 'drawable-land-mdpi/splash.png', w: 480, h: 320 },
  { path: 'drawable-land-hdpi/splash.png', w: 800, h: 480 },
  { path: 'drawable-land-xhdpi/splash.png', w: 1280, h: 720 },
  { path: 'drawable-land-xxhdpi/splash.png', w: 1600, h: 960 },
  { path: 'drawable-land-xxxhdpi/splash.png', w: 1920, h: 1280 },
];

for (const sp of splashes) {
  saveFile(
    `android/app/src/main/res/${sp.path}`,
    encodePng(sp.w, sp.h, renderSplashRgba(sp.w, sp.h))
  );
}

console.log('Assets de marca gerados: PWA (192/512), Desktop (PNG/ICO) e Android (mipmaps + splash).');
