// Local preview: `npm run dev`, then open http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

if (existsSync('.env')) process.loadEnvFile('.env');
const api = Object.fromEntries(await Promise.all(['instagram', 'league', 'headshot', 'months', 'recent', 'ever', 'night'].map(async n => [`/api/${n}`, (await import(`./api/${n}.js`)).GET])));
// The partner portal. Without a database it uses this computer's memory, so everything is gone when you stop the server.
const { createPortal, createSpots, memoryStore, redisStore } = await import('./server/portal.mjs'), db = redisStore() || memoryStore(), portal = createPortal({ db }), spots = createSpots({ db });
Object.assign(api, { '/api/portal': portal.GET, 'POST /api/portal': portal.POST, '/api/spots': spots.GET, 'POST /api/spots': spots.POST, '/api/go': spots.go });
const growth = (await import('./api/growth.js')).GET; // locked page: GROWTH_PASSWORD
const root = fileURLToPath(new URL('./site/dist', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
// The same safety headers the real site gets, so anything they block shows up here first.
const safety = Object.fromEntries(JSON.parse(await readFile(new URL('./vercel.json', import.meta.url), 'utf8')).headers[0].headers.map(h => [h.key, h.value]));
const port = Number(process.env.PORT) || 8080;

createServer(async (req, res) => {
  try {
    const { pathname, href } = new URL(req.url, 'http://localhost');
    if (/^\/growth(\/|$)/.test(pathname)) {
      const answer = await growth(new Request(`http://localhost/api/growth?file=${pathname.slice(8)}`, { headers: req.headers }));
      res.writeHead(answer.status, { ...safety, ...Object.fromEntries(answer.headers) });
      return res.end(Buffer.from(await answer.arrayBuffer()));
    }
    const run = api[(req.method === 'POST' ? 'POST ' : '') + pathname];
    if (run) {
      const parts = []; for await (const c of req) parts.push(c);
      const answer = await run(new Request(href, { method: req.method, headers: req.headers, ...(req.method === 'POST' && { body: Buffer.concat(parts) }) }));
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      return res.end(Buffer.from(await answer.arrayBuffer()));
    }
    const file = join(root, decodeURIComponent(pathname.replace(/\/$/, '/index.html').replace(/^\/partners$/, '/partners/index.html')));
    if (!file.startsWith(root + sep)) throw new Error('outside site');
    const body = await readFile(file);
    res.writeHead(200, { ...safety, 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`TipoffTalk: http://localhost:${port}`));
