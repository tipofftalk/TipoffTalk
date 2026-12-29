/* The lock on /growth. The page's files live in server/growth, outside the public site, so this is the only way to reach them.
   The password is GROWTH_PASSWORD in Vercel. No password set, or one under 12 characters, and the page stays shut for everyone. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const sha = s => createHash('sha256').update(String(s)).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));
const FILES = { 'index.html': 'text/html; charset=utf-8', 'plan.js': 'text/javascript; charset=utf-8', 'labels.js': 'text/javascript; charset=utf-8' };
const PRIVATE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', Vary: 'Authorization' };
const say = (text, status, more = {}) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...PRIVATE, ...more } });
const fromDisk = name => readFile(new URL(`./growth/${name}`, import.meta.url));

export function createGrowth({ env = process.env, read = fromDisk, wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  return {
    async GET(request) {
      const password = env.GROWTH_PASSWORD || '';
      if (password.length < 12) return say("This page isn't open yet.", 503);
      const sent = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(request.headers.get('authorization') || ''), login = sent ? Buffer.from(sent[1], 'base64').toString('utf8') : '';
      // Any name works. Only the password counts.
      if (!sent || !login.includes(':') || !same(login.slice(login.indexOf(':') + 1), password)) {
        if (sent) await wait(1000); // slows down guessing
        return say('Password needed.', 401, { 'WWW-Authenticate': 'Basic realm="TipoffTalk", charset="UTF-8"' });
      }
      const name = new URL(request.url).searchParams.get('file') || 'index.html';
      if (!Object.hasOwn(FILES, name)) return say('Not found.', 404);
      try { return new Response(await read(name), { headers: { 'Content-Type': FILES[name], ...PRIVATE } }); }
      catch { return say("The page hasn't been uploaded yet.", 404); }
    },
  };
}
