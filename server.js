import compression from 'compression';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NEWS_RAW_URL =
  process.env.NEWS_RAW_URL ||
  'https://raw.githubusercontent.com/iamliltz/forever-forge/main/content/news.json';
const NEWS_CACHE_TTL_MS = 5 * 60 * 1000;
const NEWS_FALLBACK_RETRY_MS = 30 * 1000;
const BUNDLED_NEWS_PATH = path.join(__dirname, 'content', 'news.json');
const NEWS_CATEGORIES = new Set(['hotfix', 'news', 'event']);
const NEWS_CLASSES = new Set([
  'all',
  'warrior',
  'paladin',
  'hunter',
  'rogue',
  'priest',
  'shaman',
  'mage',
  'warlock',
  'druid',
]);
const NEWS_ID_RE = /^[a-z0-9-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

let newsCache = {
  payload: null,
  source: 'bundled_fallback',
  fetchedAtUtc8: '',
  expiresAtMs: 0,
};

function formatUtc8Iso(date = new Date()) {
  const utc8 = new Date(date.getTime() + 8 * 3600 * 1000);
  const y = utc8.getUTCFullYear();
  const m = String(utc8.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc8.getUTCDate()).padStart(2, '0');
  const hh = String(utc8.getUTCHours()).padStart(2, '0');
  const mm = String(utc8.getUTCMinutes()).padStart(2, '0');
  const ss = String(utc8.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}+08:00`;
}

function isValidNewsPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (
    typeof data.schema_version !== 'string' ||
    typeof data.updated_at_utc8 !== 'string' ||
    typeof data.maintainer !== 'string' ||
    !Array.isArray(data.items)
  ) {
    return false;
  }
  for (const item of data.items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    if (typeof item.id !== 'string' || !NEWS_ID_RE.test(item.id)) return false;
    if (!NEWS_CATEGORIES.has(item.category)) return false;
    if (typeof item.published_at_utc8 !== 'string') return false;
    if (typeof item.title !== 'string' || item.title.length === 0) return false;
    if (typeof item.summary !== 'string' || item.summary.length === 0) return false;
    if (typeof item.gear_impact !== 'string') return false;
    if (
      !Array.isArray(item.affected_item_ids) ||
      !item.affected_item_ids.every((n) => Number.isInteger(n) && n >= 1)
    ) {
      return false;
    }
    if (
      !Array.isArray(item.affected_classes) ||
      !item.affected_classes.every((c) => typeof c === 'string' && NEWS_CLASSES.has(c))
    ) {
      return false;
    }
    if (typeof item.source_url !== 'string' || !/^https?:\/\//.test(item.source_url)) {
      return false;
    }
    if (typeof item.source_date !== 'string' || !DATE_RE.test(item.source_date)) return false;
    if (
      typeof item.retrieved_at_utc8 !== 'string' ||
      !DATE_RE.test(item.retrieved_at_utc8)
    ) {
      return false;
    }
    if (typeof item.pinned !== 'boolean') return false;
  }
  return true;
}

const app = express();
app.disable('x-powered-by');
app.use(compression());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'wow-forever-bis' });
});

app.get('/api/content/news', async (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=240');

  const now = Date.now();
  if (newsCache.payload && now < newsCache.expiresAtMs) {
    res.json({
      ...newsCache.payload,
      _source: newsCache.source,
      _fetched_at_utc8: newsCache.fetchedAtUtc8,
    });
    return;
  }

  const fetchedAtUtc8 = formatUtc8Iso();
  try {
    const response = await fetch(NEWS_RAW_URL, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }
    const json = await response.json();
    if (!isValidNewsPayload(json)) {
      throw new Error('Upstream news payload failed schema validation');
    }
    newsCache = {
      payload: json,
      source: 'github_raw',
      fetchedAtUtc8,
      expiresAtMs: now + NEWS_CACHE_TTL_MS,
    };
    res.json({
      ...json,
      _source: 'github_raw',
      _fetched_at_utc8: fetchedAtUtc8,
    });
    return;
  } catch (err) {
    console.warn(`[news] upstream fetch failed, using bundled fallback: ${err?.message || err}`);
  }

  try {
    const raw = await fs.readFile(BUNDLED_NEWS_PATH, 'utf-8');
    const fallbackJson = JSON.parse(raw);
    if (!isValidNewsPayload(fallbackJson)) {
      throw new Error('Bundled news payload failed schema validation');
    }
    newsCache = {
      payload: fallbackJson,
      source: 'bundled_fallback',
      fetchedAtUtc8,
      expiresAtMs: now + NEWS_FALLBACK_RETRY_MS,
    };
    res.json({
      ...fallbackJson,
      _source: 'bundled_fallback',
      _fetched_at_utc8: fetchedAtUtc8,
    });
  } catch (err) {
    console.error(`[news] bundled fallback failed: ${err?.message || err}`);
    res.status(503).json({ error: 'News content temporarily unavailable' });
  }
});

const ICON_FILENAME_RE = /^[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i;
const ICON_PROXY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DYNAMIC_ICONS = 200;
const dynamicIconCache = new Map();

const distDir = path.join(__dirname, 'dist');
app.use(
  express.static(distDir, {
    maxAge: '7d',
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (
        filePath.includes(`${path.sep}assets${path.sep}`) ||
        filePath.includes(`${path.sep}icons${path.sep}`)
      ) {
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
      }
    },
  })
);

// Dynamic proxy fallback for future unbundled icons (never falls through to SPA HTML)
app.get('/icons/:filename', async (req, res) => {
  const filename = String(req.params.filename || '').toLowerCase();
  if (!ICON_FILENAME_RE.test(filename)) {
    res.status(400).end();
    return;
  }

  const now = Date.now();
  const cached = dynamicIconCache.get(filename);
  if (cached && now < cached.expiresAtMs) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(cached.buffer);
    return;
  }

  try {
    const upstream = await fetch(
      `https://wow.zamimg.com/images/wow/icons/large/${filename}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!upstream.ok) {
      res.status(404).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.length <= 100) {
      res.status(404).end();
      return;
    }
    if (dynamicIconCache.size >= MAX_DYNAMIC_ICONS) {
      const oldestKey = dynamicIconCache.keys().next().value;
      if (oldestKey) dynamicIconCache.delete(oldestKey);
    }
    dynamicIconCache.set(filename, {
      buffer,
      contentType,
      expiresAtMs: now + ICON_PROXY_CACHE_TTL_MS,
    });
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(buffer);
  } catch {
    res.status(404).end();
  }
});

// Express 5 catch-all route for SPA fallback
app.get('/{*splat}', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
