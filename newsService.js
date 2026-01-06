const axios = require("axios");
const { normalizeWs } = require("./utils");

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
];

const NEGATIVE_TEXT_HINTS = [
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

function isLikelySpam(article) {
  const url = article?.url || "";
  const host = hostnameFromUrl(url);
  const source = normalizeWs(article?.source?.name || "").toLowerCase();
  const title = normalizeWs(article?.title || "").toLowerCase();
  const desc = normalizeWs(article?.description || "").toLowerCase();

  if (!host) return true;

  if (NEGATIVE_HOST_HINTS.some((x) => host.includes(x))) return true;
  if (NEGATIVE_TEXT_HINTS.some((x) => title.includes(x) || desc.includes(x))) return true;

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

  const { data } = await axios.get(url, {
    params: {
      q: "crypto OR cryptocurrency OR bitcoin OR ethereum OR blockchain OR defi OR stablecoin OR ETF",
      language: "en",
      sortBy: "publishedAt",
      pageSize: Math.max(10, Math.min(100, limit)),
      apiKey,
    },
  });

  const raw = Array.isArray(data?.articles) ? data.articles : [];

  const filtered = raw
    .filter((a) => a?.title && a?.url)
    .filter((a) => !isLikelySpam(a))
    .sort((a, b) => qualityScore(b) - qualityScore(a));

  return filtered.slice(0, limit);
}

module.exports = { fetchCryptoNews };
