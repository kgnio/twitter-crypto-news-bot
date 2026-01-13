const axios = require("axios");
const { normalizeWs } = require("./utils");

const MAX_TITLE_LEN = Number(process.env.MAX_TITLE_LEN || 250);
const MAX_DESC_LEN = Number(process.env.MAX_DESC_LEN || 250);

/**
 * HARD BLOCK: PR wires, affiliate aggregators, spam / low-quality sources.
 */
const HARD_BLOCK_HOSTS = [
  // Press release wires
  "globenewswire.com",
  "prnewswire.com",
  "businesswire.com",
  "accesswire.com",
  "newsfilecorp.com",
  "einpresswire.com",
  "openpr.com",
  "marketwired.com",
  "wiredrelease.com",
  "webwire.com",

  // Finance/stock PR hubs (çoğu PR basar)
  "streetinsider.com",
  "benzinga.com", 
  "investing.com", 
  "marketscreener.com",
  "stocktitan.net",
  "stockhouse.com",

  // Spam / content farms / aggregators
  "biztoc.com",
  "newsbreak.com",
  "themarketsperiodical.com",
  "cryptopolitan.com",
];

const NEGATIVE_HOST_HINTS = [
  "casino",
  "slots",
  "slot",
  "bet",
  "gambl",
  "poker",
  "sportsbook",
  "bonus",
  "no-deposit",
  "affiliate",
  "adult",

  // PR / wire hints
  "newswire",
  "pressrelease",
  "press-release",
  "wire.com",
  "globeNewswire".toLowerCase(),
  "businesswire",
  "prnewswire",
  "accesswire",

  // Aggregator hint
  "biztoc.com",
];

const NEGATIVE_TEXT_HINTS = [
  // Sponsored / advertorial / PR
  "komerční sdělení",
  "komercni sdeleni",
  "placené",
  "paid content",
  "sponsored",
  "sponsorship",
  "advertorial",
  "commercial message",
  "partner content",
  "press release",
  "press-release",
  "for immediate release",
  "globenewswire",
  "prnewswire",
  "business wire",
  "accesswire",
  "newsfile",
  "ein presswire",
  "openpr",

  // Affiliate / gambling etc
  "no deposit",
  "casino",
  "slots",
  "slot machine",
  "betting",
  "sportsbook",
  "wager",
  "gambling",
  "bonus code",
  "promo code",
  "free spins",
  "jackpot",
  "roulette",
  "blackjack",
  "poker",
  "loan",
  "payday",
];

const POSITIVE_TEXT_HINTS = [
  "bitcoin",
  "btc",
  "ethereum",
  "eth",
  "solana",
  "bnb",
  "xrp",
  "dogecoin",
  "stablecoin",
  "defi",
  "blockchain",
  "web3",
  "on-chain",
  "onchain",
  "staking",
  "layer",
  "l2",
  "rollup",
  "wallet",
  "exchange",
  "binance",
  "coinbase",
  "kraken",
  "etf",
  "sec",
  "regulation",
  "crypto",
  "cryptocurrency",
];

function hostnameFromUrl(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isHardBlockedHost(host) {
  if (!host) return true;
  // exact match or subdomain match
  return HARD_BLOCK_HOSTS.some((h) => host === h || host.endsWith("." + h));
}

function countNonEnglishChars(text) {
  const s = normalizeWs(text || "");
  if (!s) return 0;

  let count = 0;

  for (const ch of s) {
    const code = ch.codePointAt(0);

    if (code >= 0x0400 && code <= 0x04ff) count++; // Cyrillic
    else if (code >= 0x0370 && code <= 0x03ff) count++; // Greek
    else if (code >= 0x0600 && code <= 0x06ff) count++; // Arabic
    else if (code >= 0x0590 && code <= 0x05ff) count++; // Hebrew
    else if (code >= 0x4e00 && code <= 0x9fff) count++; // CJK
    else if (code >= 0x3040 && code <= 0x30ff) count++; // Hiragana/Katakana
    else if (code >= 0xac00 && code <= 0xd7af) count++; // Hangul
    else if (code >= 0x00c0 && code <= 0x024f) count++; // Latin diacritics
  }

  return count;
}

function isProbablyNonEnglish(title, desc, source) {
  const combined = `${title || ""} ${desc || ""} ${source || ""}`;
  const nonEnCount = countNonEnglishChars(combined);
  return nonEnCount >= 4;
}

function isTooLong(article) {
  const title = normalizeWs(article?.title || "");
  const desc = normalizeWs(article?.description || "");

  if (!title) return true;
  if (title.length > MAX_TITLE_LEN) return true;
  if (desc && desc.length > MAX_DESC_LEN) return true;

  return false;
}

/**
 * Basic relevance: ensure it's actually crypto-related.
 */
function hasCryptoRelevance(title, desc) {
  const t = `${title || ""} ${desc || ""}`.toLowerCase();
  const hits = POSITIVE_TEXT_HINTS.reduce(
    (n, k) => n + (t.includes(k) ? 1 : 0),
    0
  );
  return hits >= 2;
}

function isLikelySpam(article) {
  const url = article?.url || "";
  const host = hostnameFromUrl(url);

  const sourceRaw = normalizeWs(article?.source?.name || "");
  const source = sourceRaw.toLowerCase();

  const titleRaw = normalizeWs(article?.title || "");
  const descRaw = normalizeWs(article?.description || "");

  const title = titleRaw.toLowerCase();
  const desc = descRaw.toLowerCase();

  const combined = `${title} ${desc} ${source}`.toLowerCase();

  if (!host) return true;

  // HARD BLOCK domains
  if (isHardBlockedHost(host)) return true;

  // Non-English filter
  if (isProbablyNonEnglish(title, desc, source)) return true;

  // PR / wire source-name hard blocks
  if (
    source.includes("globenewswire") ||
    source.includes("prnewswire") ||
    source.includes("business wire") ||
    source.includes("accesswire") ||
    source.includes("ein presswire") ||
    source.includes("newsfile")
  ) {
    return true;
  }

  // Text-based spam signals
  if (NEGATIVE_TEXT_HINTS.some((x) => combined.includes(x))) return true;

  // Host hint spam signals
  if (NEGATIVE_HOST_HINTS.some((x) => host.includes(x))) return true;

  // If not actually crypto related, drop it
  if (!hasCryptoRelevance(titleRaw, descRaw)) return true;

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
  const posHits = POSITIVE_TEXT_HINTS.reduce(
    (n, k) => n + (t.includes(k) ? 1 : 0),
    0
  );
  score += Math.min(3, posHits); 

  return score;
}

async function fetchCryptoNews(limit = 5) {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) throw new Error("NEWS_API_KEY is missing.");

  const url = "https://newsapi.org/v2/everything";
  const poolSize = Math.max(30, Math.min(100, limit * 12));

  const { data } = await axios.get(url, {
    params: {
      q: "crypto OR cryptocurrency OR bitcoin OR ethereum OR blockchain OR defi OR stablecoin OR ETF",
      language: "en",
      sortBy: "publishedAt",
      pageSize: poolSize,
      apiKey,
    },
    timeout: 20000,
  });

  const raw = Array.isArray(data?.articles) ? data.articles : [];

  const filtered = raw
    .filter((a) => a?.title && a?.url)
    .filter((a) => !isTooLong(a))
    .filter((a) => !isLikelySpam(a))
    .sort((a, b) => qualityScore(b) - qualityScore(a));

  return filtered.slice(0, limit);
}

module.exports = { fetchCryptoNews };
