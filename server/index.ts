import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { RoomManager, type RoomManagerOptions } from './roomManager';

const MIME_TYPES: Record<string, string> = {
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
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

const COMPRESSIBLE_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.svg',
  '.txt',
]);

function applySecurityHeaders(res: http.ServerResponse): void {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

export interface AppServerOptions {
  distDir?: string;
  roomOptions?: RoomManagerOptions;
  heartbeatMs?: number;
}

export interface AppServerHandle {
  server: http.Server;
  wss: WebSocketServer;
  roomManager: RoomManager;
  close: () => Promise<void>;
}

export function createAppServer(options: AppServerOptions = {}): AppServerHandle {
  const distDir = path.resolve(options.distDir ?? 'dist');
  const roomManager = new RoomManager(options.roomOptions);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });

  const aliveSockets = new WeakMap<WebSocket, boolean>();
  const heartbeatMs = options.heartbeatMs ?? 25_000;
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (aliveSockets.get(client) === false) {
        client.terminate();
        continue;
      }
      aliveSockets.set(client, false);
      client.ping();
    }
  }, heartbeatMs);
  heartbeatInterval.unref?.();

  wss.on('connection', (ws) => {
    aliveSockets.set(ws, true);
    ws.on('pong', () => {
      aliveSockets.set(ws, true);
    });
    ws.on('message', (data) => {
      const text = typeof data === 'string' ? data : data.toString('utf8');
      roomManager.handleMessage(ws, text);
    });
    ws.on('close', () => {
      roomManager.handleDisconnect(ws);
    });
    ws.on('error', () => {
      roomManager.handleDisconnect(ws);
    });
  });

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res);

    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const rawUrl = (req.url || '/').split('?')[0];
    if (rawUrl === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(method === 'HEAD' ? undefined : 'ok\n');
      return;
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (decodedPath.includes('\0') || decodedPath.includes('..')) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const candidate = path.resolve(distDir, relPath);
    if (!candidate.startsWith(distDir + path.sep) && candidate !== distDir) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let filePath = candidate;
    let stat = await fs.stat(filePath).catch(() => null);

    if (!stat || stat.isDirectory()) {
      if (decodedPath.startsWith('/assets/') || decodedPath.startsWith('/audio/')) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      // SPA fallback to index.html
      filePath = path.join(distDir, 'index.html');
      stat = await fs.stat(filePath).catch(() => null);
      if (!stat) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Build output not found');
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset = decodedPath.startsWith('/assets/');
    const isAudioAsset = decodedPath.startsWith('/audio/');
    const etag = `W/"${stat.size}-${Math.trunc(stat.mtimeMs)}"`;
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Cache-Control',
      isHashedAsset
        ? 'public, max-age=31536000, immutable'
        : isAudioAsset
          ? 'public, max-age=604800'
          : 'no-cache'
    );
    res.setHeader('ETag', etag);

    const ifNoneMatch = req.headers['if-none-match'];
    if (
      !req.headers.range &&
      typeof ifNoneMatch === 'string' &&
      ifNoneMatch
        .split(',')
        .map((tag) => tag.trim())
        .includes(etag)
    ) {
      res.writeHead(304);
      res.end();
      return;
    }

    const body = await fs.readFile(filePath);
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (
      COMPRESSIBLE_EXTS.has(ext) &&
      body.length >= 1024 &&
      acceptEncoding.includes('gzip')
    ) {
      const zipped = zlib.gzipSync(body);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(zipped.length));
      res.writeHead(200);
      res.end(method === 'HEAD' ? undefined : zipped);
      return;
    }

    res.setHeader('Accept-Ranges', 'bytes');
    const rangeHeader = req.headers.range;
    if (typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
      const [rawStart, rawEnd] = rangeHeader.slice('bytes='.length).split('-');
      const total = body.length;
      const start = rawStart ? Number.parseInt(rawStart, 10) : 0;
      const end = rawEnd ? Math.min(total - 1, Number.parseInt(rawEnd, 10)) : total - 1;
      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        start >= total ||
        end < start
      ) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      const chunk = body.subarray(start, end + 1);
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': String(chunk.length),
      });
      res.end(method === 'HEAD' ? undefined : chunk);
      return;
    }

    res.setHeader('Content-Length', String(body.length));
    res.writeHead(200);
    res.end(method === 'HEAD' ? undefined : body);
  });

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  const close = async () => {
    clearInterval(heartbeatInterval);
    roomManager.destroy();
    for (const client of wss.clients) {
      try {
        client.close(1001, 'Server shutting down');
      } catch {
        // ignore
      }
    }
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return { server, wss, roomManager, close };
}

if (!process.env.VITEST) {
  const port = Number(process.env.PORT || 8080);
  const app = createAppServer();

  app.server.listen(port, '0.0.0.0', () => {
    console.log(`LeagueParty server listening on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    void app.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
