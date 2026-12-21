// Server-only. Reads the @tipofftalk feed and returns a small, safe list of posts.
// The access token must never appear in a response, a log line or anything in site/.
import { createHash } from 'node:crypto';

const GRAPH = 'https://graph.instagram.com';
const VERSION = 'v27.0';
const FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,alt_text,children{media_type,media_url,thumbnail_url}';
const PAGE_SIZE = 50;
const MAX_POSTS = 100;
const DAY = 86_400_000;
const REFRESH_AFTER = 7 * DAY; // Meta tokens last 60 days and can be renewed after 24 hours.
const FRESH_MS = 10 * 60_000;
const ERROR_MS = 60_000;
const STORE_KEY = 'tipofftalk:instagram-token';

export class FeedError extends Error {
  constructor(code) { super(code); this.code = code; }
}

async function getJSON(url, options = {}) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  } catch {
    // The original error can contain the full URL, and so the token. Drop it.
    throw new FeedError('network');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.error) {
    throw new FeedError(body?.error?.code === 190 ? 'token_expired' : 'upstream');
  }
  return body;
}

const graph = (path, params) => getJSON(`${GRAPH}/${path}?${new URLSearchParams(params)}`);

function tokenStore(env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const secret = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !secret) return null;
  const run = command => getJSON(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  return {
    read: async () => JSON.parse((await run(['GET', STORE_KEY])).result || 'null'),
    write: value => run(['SET', STORE_KEY, JSON.stringify(value)]),
  };
}

// The token from Vercel's settings is the starting point. With a store connected, the renewed
// token is kept there. Pasting a new token into Vercel always wins over an old stored one.
async function currentToken(env, now) {
  const seed = env.INSTAGRAM_ACCESS_TOKEN;
  const store = tokenStore(env);
  if (!store) return seed;
  const fingerprint = createHash('sha256').update(seed).digest('hex');
  let token = seed;
  try {
    const saved = await store.read();
    if (saved?.fingerprint !== fingerprint) {
      await store.write({ fingerprint, token: seed, renewedAt: now });
      return seed;
    }
    token = saved.token;
    if (now - saved.renewedAt > REFRESH_AFTER) {
      const renewed = await graph('refresh_access_token', { grant_type: 'ig_refresh_token', access_token: token });
      if (renewed.access_token) {
        token = renewed.access_token;
        await store.write({ fingerprint, token, renewedAt: now });
      }
    }
  } catch (error) {
    // The existing token is normally still valid, so carry on with it.
    console.error('instagram: token renewal failed:', error.code || 'unknown');
  }
  return token;
}

const https = value => { try { return new URL(value).protocol === 'https:' ? value : null; } catch { return null; } };
const permalink = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /^(www\.)?instagram\.com$/.test(url.hostname) ? url.href : null;
  } catch { return null; }
};
const still = media => https(media?.media_type === 'VIDEO' ? media.thumbnail_url : media?.media_url);
const kind = type => (type === 'VIDEO' ? 'video' : type === 'CAROUSEL_ALBUM' ? 'carousel' : 'image');

export function fromInstagram(m) {
  const first = m.children?.data?.[0];
  const image = m.media_type === 'CAROUSEL_ALBUM' && first?.media_type === 'VIDEO' ? still(first) : still(m) || still(first);
  return { id: String(m.id), caption: m.caption || '', kind: kind(m.media_type), image: image || null, alt: m.alt_text || '', permalink: permalink(m.permalink), date: m.timestamp || null };
}

export function fromBehold(p) {
  return { id: String(p.id), caption: p.caption || '', kind: kind(p.mediaType), image: https(p.sizes?.large?.mediaUrl) || https(p.thumbnailUrl) || (p.mediaType === 'VIDEO' ? null : https(p.mediaUrl)), alt: p.altText || '', permalink: permalink(p.permalink), date: p.timestamp || null };
}

async function instagramPosts(env, now) {
  const access_token = await currentToken(env, now);
  const me = await graph(`${VERSION}/me`, { fields: 'user_id', access_token });
  const id = me.user_id || me.data?.[0]?.user_id;
  if (!/^\d+$/.test(String(id))) throw new FeedError('upstream');
  const media = [];
  let after;
  do {
    let page;
    try {
      page = await graph(`${VERSION}/${id}/media`, { fields: FIELDS, limit: PAGE_SIZE, ...(after && { after }), access_token });
    } catch (error) {
      if (media.length) break; // Page one is enough to show the latest posts.
      throw error;
    }
    media.push(...(page.data || []));
    after = page.paging?.next ? page.paging.cursors?.after : null;
  } while (after && media.length < MAX_POSTS);
  return media.map(fromInstagram);
}

async function beholdPosts(env) {
  let host;
  try { host = new URL(env.BEHOLD_FEED_URL).host; } catch { /* handled below */ }
  if (host !== 'feeds.behold.so') throw new FeedError('bad_behold_url');
  const feed = await getJSON(env.BEHOLD_FEED_URL);
  return (feed.posts || []).map(fromBehold);
}

export async function loadPosts(env, now = Date.now()) {
  const sources = [];
  if (env.INSTAGRAM_ACCESS_TOKEN) sources.push(['instagram', instagramPosts]);
  if (env.BEHOLD_FEED_URL) sources.push(['behold', beholdPosts]);
  if (!sources.length) throw new FeedError('not_configured');
  let failure;
  for (const [source, load] of sources) {
    try {
      const posts = (await load(env, now)).filter(p => p.permalink);
      return { source, updatedAt: new Date(now).toISOString(), posts };
    } catch (error) {
      failure = error instanceof FeedError ? error : new FeedError('unknown');
      console.error(`instagram: ${source} failed:`, failure.code);
    }
  }
  throw failure;
}

// Remembers the last answer, so odd query strings or traffic spikes can't burn Meta's rate limit.
export function createHandler(env = process.env, clock = Date.now) {
  let good, failed, pending;
  const reply = (status, body, cache) => Response.json(body, { status, headers: { 'Cache-Control': cache } });
  const ok = data => reply(200, data, 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600');
  return async () => {
    const now = clock();
    if (good && now - good.at < FRESH_MS) return ok(good.data);
    if (!(failed && now - failed.at < ERROR_MS)) {
      pending ||= loadPosts(env, now)
        .then(data => { good = { at: now, data }; failed = null; })
        .catch(error => { failed = { at: now, code: error.code || 'unknown' }; })
        .finally(() => { pending = null; });
      await pending;
    }
    if (!failed) return ok(good.data);
    if (good && now - good.at < DAY) return reply(200, good.data, 'public, max-age=0, s-maxage=60');
    return reply(503, { error: failed.code === 'not_configured' ? 'not_configured' : 'unavailable' }, 'public, max-age=0, s-maxage=60');
  };
}
