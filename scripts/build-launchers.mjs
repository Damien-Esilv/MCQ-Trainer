import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const IMAGES_DIR = path.join(ROOT_DIR, 'src', 'assets', 'images');

// Palette : #000100 (0, 1, 0) et #B4D2E7 (180, 210, 231)
const INK = [0, 1, 0];
const ACCENT = [180, 210, 231];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function insideRoundedRect(x, y, rx, ry, rw, rh, radius) {
  const cx = Math.max(rx + radius, Math.min(x, rx + rw - radius));
  const cy = Math.max(ry + radius, Math.min(y, ry + rh - radius));
  if (x >= rx + radius && x <= rx + rw - radius && y >= ry && y <= ry + rh) return true;
  if (y >= ry + radius && y <= ry + rh - radius && x >= rx && x <= rx + rw) return true;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function renderLogoPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const s = size / 64;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // PNG filter 0
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;

      const inOuter = insideRoundedRect(px, py, 2 * s, 2 * s, 60 * s, 60 * s, 15 * s);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (inOuter) {
        a = 255;
        const inInner = insideRoundedRect(px, py, 14 * s, 14 * s, 36 * s, 36 * s, 10 * s);
        if (inInner) {
          const d1 = distToSegment(px, py, 23 * s, 32.5 * s, 29.5 * s, 39 * s);
          const d2 = distToSegment(px, py, 29.5 * s, 39 * s, 42 * s, 25.5 * s);
          const onCheck = Math.min(d1, d2) <= 2.3 * s;
          [r, g, b] = onCheck ? INK : ACCENT;
        } else {
          [r, g, b] = INK;
        }
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildIcoFromPng(png256) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICON
  header.writeUInt16LE(1, 4); // 1 image

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 256px
  entry[1] = 0; // 256px
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(png256.length, 8);
  entry.writeUInt32LE(22, 12); // offset after header + 1 entry

  return Buffer.concat([header, entry, png256]);
}

function buildIcnsFromPngs(png128, png256) {
  const makeIconBlock = (type, pngBuf) => {
    const hdr = Buffer.alloc(8);
    hdr.write(type, 0, 4, 'ascii');
    hdr.writeUInt32BE(pngBuf.length + 8, 4);
    return Buffer.concat([hdr, pngBuf]);
  };

  const b128 = makeIconBlock('ic07', png128);
  const b256 = makeIconBlock('ic08', png256);
  const totalLen = 8 + b128.length + b256.length;

  const rootHdr = Buffer.alloc(8);
  rootHdr.write('icns', 0, 4, 'ascii');
  rootHdr.writeUInt32BE(totalLen, 4);

  return Buffer.concat([rootHdr, b128, b256]);
}

function buildMacAppBundle(icnsBuffer) {
  const appDir = path.join(ROOT_DIR, 'QCM Trainer.app');
  const contentsDir = path.join(appDir, 'Contents');
  const macosDir = path.join(contentsDir, 'MacOS');
  const resourcesDir = path.join(contentsDir, 'Resources');

  fs.mkdirSync(macosDir, { recursive: true });
  fs.mkdirSync(resourcesDir, { recursive: true });

  fs.writeFileSync(path.join(resourcesDir, 'app-icon.icns'), icnsBuffer);

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>fr</string>
  <key>CFBundleExecutable</key>
  <string>QCM Trainer</string>
  <key>CFBundleIconFile</key>
  <string>app-icon</string>
  <key>CFBundleIdentifier</key>
  <string>local.qcm.trainer</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>QCM Trainer</string>
  <key>CFBundleDisplayName</key>
  <string>QCM Trainer</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(contentsDir, 'Info.plist'), plist, 'utf8');

  const escapedRoot = ROOT_DIR.replace(/'/g, "'\\''");
  const launcherScript = `#!/bin/bash
set -e

BAKED_DIR='${escapedRoot}'
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUNDLE_PARENT="$(cd "$SCRIPT_DIR/../../.." && pwd)"

if [ -f "$BUNDLE_PARENT/scripts/serve.mjs" ]; then
  PROJECT_DIR="$BUNDLE_PARENT"
elif [ -f "$BAKED_DIR/scripts/serve.mjs" ]; then
  PROJECT_DIR="$BAKED_DIR"
else
  osascript -e 'display alert "QCM Trainer" message "Dossier du projet introuvable. Relancez install.sh depuis le dossier QCM Trainer." as critical'
  exit 1
fi

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

find_node() {
  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi
  for candidate in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.volta/bin/node" "$HOME/.fnm/aliases/default/bin/node"; do
    if [ -x "$candidate" ]; then
      echo "$candidate"
      return 0
    fi
  done
  if [ -d "$HOME/.nvm/versions/node" ]; then
    local nvm_node
    nvm_node="$(ls -1d "$HOME/.nvm/versions/node"/*/bin/node 2>/dev/null | tail -n 1)"
    if [ -n "$nvm_node" ] && [ -x "$nvm_node" ]; then
      echo "$nvm_node"
      return 0
    fi
  fi
  return 1
}

NODE_BIN="$(find_node || true)"
if [ -z "$NODE_BIN" ]; then
  osascript -e 'display alert "Node.js requis" message "Node.js LTS est introuvable. Installez Node.js depuis https://nodejs.org puis relancez install.sh." as critical'
  exit 1
fi

if [ ! -f "$PROJECT_DIR/dist/index.html" ]; then
  osascript -e 'display alert "Build manquant" message "Exécutez ./install.sh une première fois avant de lancer QCM Trainer.app." as critical'
  exit 1
fi

cd "$PROJECT_DIR"
nohup "$NODE_BIN" "$PROJECT_DIR/scripts/serve.mjs" >/dev/null 2>&1 &
`;

  const execPath = path.join(macosDir, 'QCM Trainer');
  fs.writeFileSync(execPath, launcherScript, { encoding: 'utf8', mode: 0o755 });
  fs.chmodSync(execPath, 0o755);
}

fs.mkdirSync(IMAGES_DIR, { recursive: true });
const png128 = renderLogoPng(128);
const png256 = renderLogoPng(256);
const icoBuf = buildIcoFromPng(png256);
const icnsBuf = buildIcnsFromPngs(png128, png256);

fs.writeFileSync(path.join(IMAGES_DIR, 'app-icon.png'), png256);
fs.writeFileSync(path.join(IMAGES_DIR, 'app-icon.ico'), icoBuf);
fs.writeFileSync(path.join(IMAGES_DIR, 'app-icon.icns'), icnsBuf);

buildMacAppBundle(icnsBuf);
console.log('Icônes (.png, .ico, .icns) et bundle QCM Trainer.app générés avec succès.');
