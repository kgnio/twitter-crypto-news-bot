const axios = require("axios");
const { normalizeWs } = require("./utils");

const MAX_TITLE_LEN = Number(process.env.MAX_TITLE_LEN || 250);
const MAX_DESC_LEN = Number(process.env.MAX_DESC_LEN || 250);

const DEFAULT_POOL_MULT = Number(process.env.NEWS_POOL_MULT || 20);
const MIN_POOL_SIZE = Number(process.env.MIN_POOL_SIZE || 60);
const MAX_POOL_SIZE = Number(process.env.MAX_POOL_SIZE || 100);

const MAX_PAGES = Number(process.env.NEWS_MAX_PAGES || 4);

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
  "globenewswire.com",
];

const HARD_BLOCK_PHRASES = [
  "price prediction",
  "price target",
  "prediction 2030",
  "prediction 2040",
  "could go to",
  "will hit",
  "to $1 million",
  "$1 million",
  "anonymous analyst",
  "anon analyst",
  "insider says",
  "rumor has it",
  "sources say",
  "sponsored",
  "paid content",
  "advertorial",
  "partner content",
  "press release",
  "casino",
  "betting",
  "sportsbook",
  "slots",
  "jackpot",
  "bonus code",
  "promo code",
  "airdrop claim",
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
  // Core crypto / markets
  "crypto",
  "cryptocurrency",
  "digital asset",
  "bitcoin",
  "btc",
  "ethereum",
  "eth",
  "solana",
  "bnb",
  "stablecoin",
  "defi",
  "blockchain",

  // Exchanges / companies
  "exchange",
  "binance",
  "coinbase",
  "kraken",
  "microstrategy",
  "blackrock",
  "fidelity",
  "grayscale",

  // Regulation / policy (expanded)
  "sec",
  "cftc",
  "doj",
  "senate",
  "congress",
  "treasury",
  "regulation",
  "regulatory",
  "lawmakers",
  "bill",
  "sanctions",
  "compliance",
  "kyc",
  "aml",
  "bank",
  "banks",
  "debanking",
  "bank secrecy act",
  "bsa",
  "fincen",
  "ofac",
  "sec filing",
  "10-k",
  "10q",
  "10-q",
  "8-k",
  "8k",

  // ETFs / institutional
  "etf",
  "spot etf",
  "issuer",
  "custody",
  "institutional",
  "asset manager",
  "hedge fund",
  "pension",
  "public company",

  // Derivatives / on-chain
  "on-chain",
  "onchain",
  "derivatives",
  "futures",
  "options",
  "perps",
  "perpetual",
  "funding rate",
  "open interest",
  "liquidation",
  "liquidations",
  "whale",
  "whales",
  "wallet",
  "exchange inflow",
  "exchange outflow",

  // Infrastructure / tech
  "staking",
  "layer",
  "l2",
  "protocol",
];

const HARD_BLOCK_REGEXES = [
  /\bprice\s+prediction\b/i,
  /\bprice\s+target\b/i,
  /\b(prediction|forecast)\s+20(2[5-9]|[3-9]\d)\b/i,
  /\b(anonymous|unnamed|pseudonymous)\s+analyst\b/i,
  /\b(could|may|might)\s+(reach|hit|go to)\s+\$?\d+/i,
];

const SLOT_PRIORITY_KEYS = {
  EU_OPEN: [
    "etf",
    "spot etf",
    "sec",
    "regulation",
    "regulatory",
    "bill",
    "lawmakers",
    "clarity act",
    "market structure",
    "macro",
    "inflation",
    "cpi",
    "rates",
    "rate cut",
    "rate hike",
    "fed",
    "fomc",
    "treasury",
    "debt",
    "yield",
    "bond",
    "earnings",
    "balance sheet",
    "guidance",
    "revenue",
    "net income",
    "institutional",
    "asset manager",
    "hedge fund",
    "blackrock",
    "fidelity",
    "ark",
    "grayscale",
    "microstrategy",
    "coinbase",
  ],
  US_PRE: [
    "on-chain",
    "onchain",
    "glassnode",
    "cryptoquant",
    "nansen",
    "arkham",
    "whale",
    "whales",
    "wallet",
    "exchange inflow",
    "exchange outflow",
    "liquidation",
    "liquidations",
    "funding rate",
    "open interest",
    "oi",
    "perps",
    "perpetual",
    "derivatives",
    "futures",
    "options",
  ],
  US_OPEN: [
    "breaking",
    "sec",
    "etf",
    "approval",
    "lawsuit",
    "settlement",
    "institutional",
    "asset manager",
    "treasury",
    "public company",
    "coinbase",
    "binance",
    "exchange",
    "hack",
    "hacked",
    "exploit",
    "suspended",
    "halted",
  ],
  US_PRIME: [
    "analysis",
    "report",
    "research",
    "data",
    "earnings",
    "balance sheet",
    "guidance",
    "revenue",
    "outlook",
    "macro",
    "inflation",
    "rates",
    "fed",
    "on-chain",
    "onchain",
    "whale",
    "funding rate",
    "liquidation",
  ],
};

const PRIORITY_RULES = [
  { w: 8, keys: ["etf", "spot etf", "bitcoin etf", "ethereum etf"] },
  { w: 7, keys: ["sec", "securities and exchange commission"] },
  {
    w: 7,
    keys: [
      "regulation",
      "regulatory",
      "bill",
      "lawmakers",
      "clarity act",
      "market structure",
    ],
  },
  {
    w: 7,
    keys: [
      "earnings",
      "quarter",
      "q1",
      "q2",
      "q3",
      "q4",
      "balance sheet",
      "guidance",
      "revenue",
      "net income",
    ],
  },
  {
    w: 7,
    keys: [
      "institutional",
      "asset manager",
      "hedge fund",
      "pension",
      "treasury",
      "corporate",
      "public company",
    ],
  },
  {
    w: 6,
    keys: [
      "blackrock",
      "fidelity",
      "ark",
      "grayscale",
      "vanguard",
      "microstrategy",
      "coinbase",
    ],
  },
  {
    w: 6,
    keys: [
      "on-chain",
      "onchain",
      "glassnode",
      "cryptoquant",
      "nansen",
      "arkham",
      "whale",
      "whales",
      "wallet",
      "exchange inflow",
      "exchange outflow",
    ],
  },
  {
    w: 6,
    keys: [
      "liquidation",
      "liquidations",
      "funding rate",
      "open interest",
      "oi",
      "perps",
      "perpetual",
      "derivatives",
    ],
  },
];

const SOFT_PENALTIES = [
  { w: -6, keys: ["giveaway", "win", "free", "airdrop"] },
  { w: -5, keys: ["meme coin", "memecoin"] },
  { w: -4, keys: ["influencer", "youtuber", "tiktok"] },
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

async function fetchPage({ apiKey, pageSize, page }) {
  const url = "https://newsapi.org/v2/everything";

  const { data } = await axios.get(url, {
    params: {
      q: "crypto OR cryptocurrency OR bitcoin OR ethereum OR blockchain OR defi OR stablecoin OR ETF",
      language: "en",
      sortBy: "publishedAt",
      pageSize,
      page,
      apiKey,
    },
    timeout: 20000,
  });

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
    Math.min(MAX_POOL_SIZE, limit * DEFAULT_POOL_MULT)
  );

  const page1 = await fetchPage({ apiKey, pageSize, page: 1 });
  let pool = dedupeByUrl(page1);

  let picked = filterAndSort(pool, limit, slot);
  if (picked.length) return picked;

  for (let p = 2; p <= MAX_PAGES; p++) {
    const next = await fetchPage({ apiKey, pageSize, page: p });
    pool = dedupeByUrl([...pool, ...next]);

    picked = filterAndSort(pool, limit, slot);
    if (picked.length) return picked;
  }

  return [];
}

module.exports = { fetchCryptoNews };
