const axios = require("axios");
const { normalizeWs } = require("./utils");

const MAX_TITLE_LEN = Number(process.env.MAX_TITLE_LEN || 250);
const MAX_DESC_LEN = Number(process.env.MAX_DESC_LEN || 250);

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
  "biztoc.com",
];

const NEGATIVE_TEXT_HINTS = [
  "komerční sdělení",
  "komercni sdeleni",
  "placené",
  "paid content",
  "sponsored",
  "advertorial",
  "commercial message",
  "partner content",
  "press release",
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
  "sec",
  "etf",
  "on-chain",
  "onchain",
  "exchange",
  "binance",
  "coinbase",
  "kraken",
  "derivatives",
  "staking",
  "layer",
  "l2",
  "protocol",
  "stablecoin",
];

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

function isLikelySpam(article) {
  const url = article?.url || "";
  const host = hostnameFromUrl(url);
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();
  const combined = `${title} ${desc} ${source}`.toLowerCase();

  if (isProbablyNonEnglish(title, desc, source)) return true;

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

  const positiveHits = POSITIVE_TEXT_HINTS.reduce(
    (n, k) => n + (title.includes(k) || desc.includes(k) ? 1 : 0),
    0
  );

  const negativeHits = NEGATIVE_TEXT_HINTS.reduce(
    (n, k) => n + (title.includes(k) ? 1 : 0),
    0
  );

  if (positiveHits === 0) return true;
  if (negativeHits >= 1 && positiveHits <= 1) return true;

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
