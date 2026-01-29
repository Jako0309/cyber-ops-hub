/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs');
const http = require('http');
const next = require('next');
const path = require('path');
const { parse } = require('url');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';

function loadEnvFile(filename, { skipKeys = [] } = {}) {
  const full = path.join(process.cwd(), filename);
  if (!fs.existsSync(full)) return;
  const content = fs.readFileSync(full, 'utf8');
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    if (!key) continue;
    if (skipKeys.includes(key)) continue;
    if (process.env[key] !== undefined) continue;
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

// 仅在未提供 DATABASE_URL 时尝试从本地 env 文件加载
if (!process.env.DATABASE_URL) {
  // 本地开发建议使用 .env.local，避免 docker 的 .env（可能包含 NODE_ENV=production）影响 dev
  loadEnvFile('.env.local', { skipKeys: dev ? ['NODE_ENV'] : [] });
  if (!process.env.DATABASE_URL) {
    loadEnvFile('.env', { skipKeys: dev ? ['NODE_ENV'] : [] });
  }
}

const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT || '3001', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      try {
        const parsedUrl = parse(req.url, true);
        handle(req, res, parsedUrl);
      } catch (err) {
        console.error('[server] request error:', err);
        res.statusCode = 500;
        res.end('internal error');
      }
    });

    const io = new Server(server, {
      path: '/socket.io',
      cors: {
        origin: true,
        methods: ['GET', 'POST'],
      },
    });

    // Expose to route handlers for broadcast
    globalThis.__cyberOpsHubIO = io;

    io.on('connection', (socket) => {
      const actorId =
        (socket.handshake.auth && socket.handshake.auth.actorId) ||
        socket.handshake.headers['x-actor-id'] ||
        'unknown';
      socket.data.actorId = typeof actorId === 'string' ? actorId : 'unknown';
      socket.emit('hello', { ok: true });
    });

    server.listen(port, hostname, () => {
      console.log(`[server] ready: http://${hostname}:${port}`);
    });
  })
  .catch((err) => {
    console.error('[server] failed to start:', err);
    process.exit(1);
  });

