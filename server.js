import express from 'express';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from './worker/index.js';

if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional
  }
}

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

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
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function mimeTypeFor(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function createAssetsBinding(publicDir) {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';

      const relative = pathname.replace(/^\/+/, '');
      let filePath = path.resolve(publicDir, relative);
      if (filePath !== publicDir && !filePath.startsWith(publicDir + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }

      try {
        let info = await stat(filePath);
        if (info.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
          info = await stat(filePath);
        }
        if (!info.isFile()) {
          return new Response('Not Found', { status: 404 });
        }

        const bytes = await readFile(filePath);
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
        const headers = new Headers({
          'content-type': mimeTypeFor(filePath),
          etag: `"${hash}"`,
        });

        const body = request.method === 'HEAD' ? null : bytes;
        return new Response(body, { status: 200, headers });
      } catch {
        return new Response('Not Found', { status: 404 });
      }
    },
  };
}

const env = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || '',
  FEEDBACK_CHAT_ID: process.env.FEEDBACK_CHAT_ID || '',
  FOUNDER_ID: process.env.FOUNDER_ID || '',
  ALLOW_EXTERNAL_WEB: process.env.ALLOW_EXTERNAL_WEB ?? '1',
  ASSETS: createAssetsBinding(PUBLIC_DIR),
  // BOT_KV omitted in Node runtime; worker/store.js uses its in-memory Map fallback.
};

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.raw({ type: '*/*', limit: '2mb' }));

app.use(async (req, res) => {
  try {
    const protocol = req.protocol || 'http';
    const host = req.get('host') || `localhost:${PORT}`;
    const targetUrl = `${protocol}://${host}${req.originalUrl}`;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.set(key, String(value));
      }
    }
    if (!headers.has('cf-connecting-ip') && req.ip) {
      headers.set('cf-connecting-ip', req.ip);
    }

    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const body = hasBody && Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body : undefined;

    const webRequest = new Request(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    const webResponse = await worker.fetch(webRequest, env);

    res.status(webResponse.status);
    webResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'transfer-encoding') return;
      res.setHeader(key, value);
    });

    if (req.method === 'HEAD' || webResponse.status === 204 || webResponse.status === 304) {
      res.end();
      return;
    }

    const responseBuffer = Buffer.from(await webResponse.arrayBuffer());
    res.end(responseBuffer);
  } catch (error) {
    console.error('Server request error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'internal_error' });
    }
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
