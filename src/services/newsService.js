const axios = require("axios");
const { normalizeWs, buildFallbackSearchHints } = require("../utils/utils");
const {
  NEWS_DOMAINS_ALLOW,
  NEGATIVE_HOST_HINTS,
  HARD_BLOCK_PHRASES,
  NEGATIVE_TEXT_HINTS,
  POSITIVE_TEXT_HINTS,
  CRYPTO_ANCHORS,
  CRYPTO_ANCHOR_REGEXES,
  HARD_BLOCK_REGEXES,
  SLOT_PRIORITY_KEYS,
  PRIORITY_RULES,
  SOFT_PENALTIES,
} = require("../rules/newsRules");

const MAX_TITLE_LEN = Number(process.env.MAX_TITLE_LEN || 250);
const MAX_DESC_LEN = Number(process.env.MAX_DESC_LEN || 250);

const DEFAULT_POOL_MULT = Number(process.env.NEWS_POOL_MULT || 20);
const MIN_POOL_SIZE = Number(process.env.MIN_POOL_SIZE || 60);
const MAX_POOL_SIZE = Number(process.env.MAX_POOL_SIZE || 100);

const MAX_PAGES = Number(process.env.NEWS_MAX_PAGES || 4);

function hostnameFromUrl(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function countNonEnglishChars(text) {
  const s = normalizeWs(text || "");
  if (!s) return 0;

  let count = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code >= 0x0400 && code <= 0x04ff) count++;
    else if (code >= 0x0370 && code <= 0x03ff) count++;
    else if (code >= 0x0600 && code <= 0x06ff) count++;
    else if (code >= 0x0590 && code <= 0x05ff) count++;
    else if (code >= 0x4e00 && code <= 0x9fff) count++;
    else if (code >= 0x3040 && code <= 0x30ff) count++;
    else if (code >= 0xac00 && code <= 0xd7af) count++;
    else if (code >= 0x00c0 && code <= 0x024f) count++;
  }
  return count;
}

function isProbablyNonEnglish(title, desc, source) {
  const combined = `${title || ""} ${desc || ""} ${source || ""}`;
  return countNonEnglishChars(combined) >= 4;
}

function isTooLong(article) {
  const title = normalizeWs(article?.title || "");
  const desc = normalizeWs(article?.description || "");

  if (!title) return true;
  if (title.length > MAX_TITLE_LEN) return true;
  if (desc && desc.length > MAX_DESC_LEN) return true;
  return false;
}

function hasHardBlockPhrase(article) {
  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const combined = `${title} ${desc} ${source}`.toLowerCase();

  if (HARD_BLOCK_PHRASES.some((p) => combined.includes(p))) return true;
  if (HARD_BLOCK_REGEXES.some((re) => re.test(combined))) return true;

  return false;
}

function hasCryptoAnchor(article) {
  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const combined = `${title} ${desc} ${source}`.toLowerCase();

  if (CRYPTO_ANCHOR_REGEXES.some((re) => re.test(combined))) return true;
  if (CRYPTO_ANCHORS.some((k) => combined.includes(k))) return true;

  return false;
}

function isLikelySpam(article) {
  const url = article?.url || "";
  const host = hostnameFromUrl(url);
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();
  const combined = `${title} ${desc} ${source}`.toLowerCase();

  if (isProbablyNonEnglish(title, desc, source)) return true;
  if (hasHardBlockPhrase(article)) return true;

  if (
    combined.includes("komerční sdělení") ||
    combined.includes("komercni sdeleni")
  )
    return true;

  if (
    combined.includes("sponsored") ||
    combined.includes("advertorial") ||
    combined.includes("paid content")
  )
    return true;

  if (!host) return true;

  if (NEGATIVE_HOST_HINTS.some((x) => host.includes(x))) return true;
  if (NEGATIVE_TEXT_HINTS.some((x) => title.includes(x) || desc.includes(x)))
    return true;

  if (!hasCryptoAnchor(article)) return true;

  const positiveHits = POSITIVE_TEXT_HINTS.reduce(
    (n, k) => n + (title.includes(k) || desc.includes(k) ? 1 : 0),
    0,
  );

  if (positiveHits === 0) return true;

  if (source.includes("blog") && positiveHits <= 1) return true;

  return false;
}

function qualityScore(article) {
  const title = normalizeWs(article?.title || "");
  const desc = normalizeWs(article?.description || "");
  const img = normalizeWs(article?.urlToImage || "");
  const host = hostnameFromUrl(article?.url || "");

  let score = 0;

  if (title.length >= 40) score += 2;
  if (title.length >= 70) score += 1;

  if (desc.length >= 120) score += 2;
  else if (desc.length >= 60) score += 1;

  if (img) score += 2;
  if (host) score += 1;

  const t = `${title} ${desc}`.toLowerCase();
  if (POSITIVE_TEXT_HINTS.some((k) => t.includes(k))) score += 1;

  return score;
}

function priorityScore(article) {
  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const combined = `${title} ${desc} ${source}`.toLowerCase();

  let s = 0;

  for (const r of PRIORITY_RULES) {
    if (r.keys.some((k) => combined.includes(k))) s += r.w;
  }

  for (const r of SOFT_PENALTIES) {
    if (r.keys.some((k) => combined.includes(k))) s += r.w;
  }

  return s;
}

function slotBoostScore(article, slot = "EU_OPEN") {
  const keys = SLOT_PRIORITY_KEYS[slot] || SLOT_PRIORITY_KEYS.EU_OPEN;
  if (!keys || !keys.length) return 0;

  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const combined = `${title} ${desc} ${source}`.toLowerCase();

  let hits = 0;
  for (const k of keys) {
    if (k && combined.includes(k)) hits++;
  }

  if (hits >= 6) return 10;
  if (hits >= 4) return 8;
  if (hits >= 2) return 5;
  if (hits >= 1) return 2;
  return 0;
}

function finalScore(article, slot) {
  return (
    qualityScore(article) +
    priorityScore(article) +
    slotBoostScore(article, slot)
  );
}

function dedupeByUrl(list) {
  const seen = new Set();
  const out = [];
  for (const a of list || []) {
    const u = a?.url;
    if (!u || seen.has(u)) continue;
    seen.add(u);
    out.push(a);
  }
  return out;
}

async function fetchPage({ apiKey, pageSize, page, q, searchIn }) {
  const url = "https://newsapi.org/v2/everything";

  const params = {
    q,
    searchIn: searchIn || "title,description",
    language: "en",
    sortBy: "publishedAt",
    pageSize,
    page,
    apiKey,
    domains: NEWS_DOMAINS_ALLOW.join(","),
  };

  const { data } = await axios.get(url, { params, timeout: 20000 });
  return Array.isArray(data?.articles) ? data.articles : [];
}

function filterAndSort(raw, limit, slot) {
  const filtered = (raw || [])
    .filter((a) => a?.title && a?.url)
    .filter((a) => !isTooLong(a))
    .filter((a) => !isLikelySpam(a))
    .sort((a, b) => finalScore(b, slot) - finalScore(a, slot));

  return filtered.slice(0, limit);
}

async function fetchCryptoNews(limit = 5, opts = {}) {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) throw new Error("NEWS_API_KEY is missing.");

  const slot = (opts?.slot || process.env.SLOT || "EU_OPEN").toUpperCase();

  const pageSize = Math.max(
    MIN_POOL_SIZE,
    Math.min(MAX_POOL_SIZE, limit * DEFAULT_POOL_MULT),
  );

  const variants = buildFallbackSearchHints();

  for (const v of variants) {
    const q = v.q;
    const searchIn = v.searchIn || "title,description";

    const page1 = await fetchPage({ apiKey, pageSize, page: 1, q, searchIn });
    let pool = dedupeByUrl(page1);

    let picked = filterAndSort(pool, limit, slot);
    if (picked.length) return picked;

    for (let p = 2; p <= MAX_PAGES; p++) {
      const next = await fetchPage({ apiKey, pageSize, page: p, q, searchIn });
      pool = dedupeByUrl([...pool, ...next]);

      picked = filterAndSort(pool, limit, slot);
      if (picked.length) return picked;
    }
  }

  return [];
}

module.exports = { fetchCryptoNews };
