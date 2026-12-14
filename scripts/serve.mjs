import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const NO_OPEN = process.argv.includes('--no-open');
const DEFAULT_PORT = 45678;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('Build introuvable dans dist/. Exécutez "npm run build" d’abord.');
  process.exit(1);
}

let activeClients = 0;
let hasSeenClient = false;
let shutdownTimer = null;

function cancelShutdown() {
  if (shutdownTimer) {
    clearTimeout(shutdownTimer);
    shutdownTimer = null;
  }
}

function scheduleShutdown(delayMs = 4000) {
  if (!hasSeenClient) return;
  cancelShutdown();
  shutdownTimer = setTimeout(() => {
    if (activeClients <= 0) {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 500).unref();
    }
  }, delayMs);
}

function openBrowser(url, onDone) {
  if (NO_OPEN) {
    if (onDone) onDone();
    return;
  }
  const cb = () => {
    if (onDone) onDone();
  };
  if (process.platform === 'darwin') {
    execFile('open', [url], cb);
  } else if (process.platform === 'win32') {
    execFile('cmd.exe', ['/c', 'start', '', url], cb);
  } else {
    execFile('xdg-open', [url], cb);
  }
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
  const pathname = decodeURIComponent(reqUrl.pathname);

  if (pathname === '/__qcm_health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ app: 'qcm-trainer' }));
    return;
  }

  if (pathname === '/__qcm_events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write('retry: 2000\n: connected\n\n');
    hasSeenClient = true;
    activeClients += 1;
    cancelShutdown();

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      activeClients = Math.max(0, activeClients - 1);
      if (activeClients === 0) {
        scheduleShutdown(4000);
      }
    });
    return;
  }

  if (pathname === '/__qcm_bye') {
    res.writeHead(204);
    res.end();
    if (activeClients <= 0) {
      scheduleShutdown(3000);
    }
    return;
  }

  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  let targetPath = path.resolve(DIST_DIR, relative);

  if (!targetPath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const hasAssetExtension = path.extname(pathname) !== '';
  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
    if (hasAssetExtension || pathname.startsWith('/assets/')) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    targetPath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isHtml = ext === '.html';

  fs.readFile(targetPath, (err, data) => {
    if (err) {
      res.writeHead(500);
      res.end('Internal Server Error');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      ...(isHtml ? { 'Cache-Control': 'no-store, no-cache, must-revalidate' } : {}),
    });
    res.end(data);
  });
});

function checkExistingInstance(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/__qcm_health`, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk.toString();
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve(parsed?.app === 'qcm-trainer');
        } catch {
          resolve(false);
        }
      });
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function listenOnPort(port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}

async function startServer() {
  const customPort = process.env.PORT ? Number(process.env.PORT) : null;
  const preferredPort = customPort && Number.isFinite(customPort) ? customPort : DEFAULT_PORT;

  try {
    await listenOnPort(preferredPort);
  } catch (err) {
    if (err && err.code === 'EADDRINUSE') {
      const alreadyRunning = await checkExistingInstance(preferredPort);
      if (alreadyRunning) {
        const url = `http://127.0.0.1:${preferredPort}/`;
        console.log(`QCM Trainer déjà actif sur ${url}`);
        openBrowser(url, () => process.exit(0));
        return;
      }
      // Port occupé par un autre programme : repli sur un port libre
      await listenOnPort(0);
    } else {
      throw err;
    }
  }

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    process.exit(1);
  }
  const url = `http://127.0.0.1:${addr.port}/`;
  console.log(`QCM Trainer démarré sur ${url}`);
  openBrowser(url);
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});

process.on('SIGINT', () => {
  server.close(() => process.exit(0));
});
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
