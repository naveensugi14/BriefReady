import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ENV_LOCAL = path.join(ROOT, '.env.local');
const PORT = Number(process.env.PORT || 3000);
const HOST = '127.0.0.1';

// Load .env.local into process.env only (never print values)
if (fs.existsSync(ENV_LOCAL)) {
  for (const line of fs.readFileSync(ENV_LOCAL, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim();
    }
  }
}

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

// Reuse Vite SSR strictly to import the real TypeScript /api/*.ts handlers
const vite = await createViteServer({
  root: ROOT,
  server: { middlewareMode: true },
  appType: 'custom',
  ssr: { external: ['@google/genai', 'zod', '@vercel/node'] },
});

const apiRoutes = {
  '/api/health': (await vite.ssrLoadModule('/api/health.ts')).default,
  '/api/analyse': (await vite.ssrLoadModule('/api/analyse.ts')).default,
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function wrapVercelRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(data));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    const pathname = decodeURIComponent(urlObj.pathname);

    // 1. Real serverless /api/* endpoints
    if (pathname in apiRoutes) {
      const handler = apiRoutes[pathname];
      const wrappedRes = wrapVercelRes(res);
      let parsedBody = undefined;
      if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
        const raw = await readRawBody(req);
        if (raw) {
          try {
            parsedBody = JSON.parse(raw);
          } catch {
            // Pass raw string so handler returns clean 400 INVALID_REQUEST
            parsedBody = raw;
          }
        }
      }
      req.body = parsedBody;
      req.query = Object.fromEntries(urlObj.searchParams.entries());
      await handler(req, wrappedRes);
      return;
    }

    if (pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: `API route not found: ${pathname}` }));
      return;
    }

    // 2. Serve built static assets from dist/ with zero stalls
    const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    const candidate = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel);
    const resolved = path.resolve(candidate);
    if (!resolved.startsWith(DIST_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    let filePath = resolved;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const data = fs.readFileSync(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(data);
  } catch (err) {
    console.error('Local server error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`BriefReady running cleanly at http://localhost:${PORT}/ (http://${HOST}:${PORT}/)`);
  console.log(`API mounted: /api/health, /api/analyse`);
  console.log(`GEMINI_API_KEY configured: ${Boolean(process.env.GEMINI_API_KEY)}`);
  console.log(`GEMINI_MODEL configured: ${Boolean(process.env.GEMINI_MODEL)}`);
});
