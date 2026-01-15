const crypto = require("crypto");
const MAX_POST_CHARS = Number(process.env.MAX_POST_CHARS || 280);

function normalizeWs(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function splitIntoSentences(text) {
  const cleaned = normalizeWs(text)
    .replace(/•/g, ". ")
    .replace(/(\r\n|\n|\r)+/g, " ")
    .trim();

  if (!cleaned) return [];

  return cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cleanDescription(desc) {
  const t = normalizeWs(desc || "");
  if (!t) return "";

  const badPhrases = [
    "appeared first on",
    "the post",
    "read more",
    "continue reading",
  ];

  const lower = t.toLowerCase();
  if (badPhrases.some((p) => lower.includes(p))) {
    const cutAt = badPhrases
      .map((p) => lower.indexOf(p))
      .filter((i) => i >= 0)
      .sort((a, b) => a - b)[0];

    const sliced = normalizeWs(t.slice(0, cutAt));
    return sliced;
  }

  return t;
}

function takeCleanSentences(text, count = 2) {
  const cleaned = cleanDescription(text);
  const sentences = splitIntoSentences(cleaned);

  if (!sentences.length) return "";

  const out = sentences.slice(0, Math.max(1, Math.min(3, count))).join(" ");
  return out
    .replace(/\s*\u2026\s*$/g, "")
    .replace(/\s*\.\.\.\s*$/g, "")
    .trim();
}

function extractSourceLabel(article) {
  const name = normalizeWs(article?.source?.name || "");
  if (name) return name;

  const url = article?.url || "";
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host;
  } catch {
    return "";
  }
}

function hostnameFromUrl(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isJunkLine(s) {
  const t = normalizeWs(s || "");
  if (!t) return true;

  if (t.length <= 20 && /(inc\.?|ltd\.?|llc|corp\.?|plc|group)$/i.test(t))
    return true;

  if (t.split(" ").length <= 3 && !/[.!?]/.test(t)) return true;

  if (!t.includes(" ") && t.length <= 18) return true;

  return false;
}

function seedBytes(seedStr) {
  return crypto
    .createHash("sha256")
    .update(String(seedStr || ""), "utf8")
    .digest();
}

function seedByte(seedStr, idx = 0) {
  const b = seedBytes(seedStr);
  return b[idx % b.length];
}

function pickDeterministic(list, seedStr, idx = 0) {
  const arr = Array.isArray(list) ? list.filter(Boolean) : [];
  if (!arr.length) return "";
  const b = seedByte(seedStr, idx);
  return arr[b % arr.length];
}

const HARD_BLOCK_HOSTS = [
  "pypi.org",
  "www.pypi.org",
  "npmjs.com",
  "www.npmjs.com",
  "github.com",
  "www.github.com",
  "docs.python.org",
  "readthedocs.io",
  "medium.com",
];

const DEV_CONTENT_KEYS = [
  "pypi",
  "npm",
  "package",
  "packages",
  "library",
  "sdk",
  "api reference",
  "documentation",
  "docs",
  "release",
  "released",
  "version",
  "changelog",
  "readme",
  "installation",
  "pip install",
  "requirements.txt",
];

const HARD_BLOCK_PHRASES = [
  "thought experiment",
  "in this essay",
  "this essay",
  "op-ed",
  "op ed",
  "opinion",
  "editorial",
  "game theory",
  "buddhist",
  "spiritual",
  "philosoph",
  "material sufficiency",
];

const SOURCE_BLOCK_HINTS = ["resilience", "cryptonews", "medium"];

const ENTERTAINMENT_BLOCK_HINTS = [
  "golden globes",
  "oscars",
  "grammys",
  "diCaprio",
  "leonardo",
  "lip reader",
  "viral",
  "celebrity",
  "theories",
  "boredpanda",
];

const NON_CRYPTO_FINANCE_BLOCK_HINTS = [
  "stock exchange",
  "athens stock exchange",
  "general index",
  "banking signature",
  "bps",
  "basis points",
  "g-sec",
  "gsec",
  "g sec",
  "gilts",
  "bunds",
  "government bonds",
  "sovereign bonds",
];

const CRYPTO_ANCHORS_STRICT = [
  "crypto",
  "cryptocurrency",
  "digital asset",
  "bitcoin",
  "btc",
  "ethereum",
  "eth",
  "solana",
  "defi",
  "stablecoin",
  "usdc",
  "usdt",
  "blockchain",
  "web3",
  "token",
  "airdrop",
  "on-chain",
  "onchain",
  "wallet",
  "staking",
  "validator",
  "tvl",
  "gas",
  "fees",
  "etf",
  "spot etf",
  "dex",
  "cex",
  "layer 2",
  "l2",
];

const CRYPTO_BRAND_ANCHORS = [
  "coinbase",
  "binance",
  "kraken",
  "okx",
  "bybit",
  "bitstamp",
  "gemini",
  "grayscale",
  "blackrock",
  "fidelity",
  "microstrategy",
];

const STRONG_CRYPTO_KEYS = [
  "bitcoin",
  "btc",
  "ethereum",
  "eth",
  "solana",
  "defi",
  "stablecoin",
  "usdc",
  "usdt",
  "etf",
  "spot etf",
  "binance",
  "coinbase",
  "kraken",
  "on-chain",
  "onchain",
  "tvl",
  "gas",
  "fees",
  "staking",
  "custody",
  "wallet",
  "layer 2",
  "l2",
  "airdrop",
  "token",
  "tokenization",
  "mica",
  "esma",
  "consob",
  "market structure",
  "stablecoin bill",
  "crypto bill",
  "crypto regulation",
  "regulatory clarity",
];

const GEO_CYBER_KEYS = [
  "un sanctions",
  "united nations",
  "dprk",
  "democratic people's republic of korea",
  "north korea",
  "it worker",
  "it workers",
  "cyber",
  "cybersecurity",
  "espionage",
  "evasion",
  "multilateral sanctions monitoring team",
  "msmt",
  "globalsecurity.org",
];

const CRIME_SCAM_KEYS = [
  "kidnap",
  "kidnapping",
  "abduction",
  "ransom",
  "wrench attack",
  "robbery",
  "scam",
  "scams",
  "fraud",
  "ponzi",
  "job scam",
  "job scams",
  "human trafficking",
  "trafficking",
  "extradition",
  "bust",
  "arrested",
  "arrest",
  "police",
];

function looksLikeDevContent(title, desc) {
  const t = `${title || ""} ${desc || ""}`.toLowerCase();
  return DEV_CONTENT_KEYS.some((k) => t.includes(k));
}

function isCryptoRelevant({ title, desc, source, url }) {
  const tt = `${title || ""} ${desc || ""} ${source || ""} ${
    url || ""
  }`.toLowerCase();

  const host = hostnameFromUrl(url);
  if (host && HARD_BLOCK_HOSTS.includes(host)) return false;

  if (HARD_BLOCK_PHRASES.some((p) => tt.includes(p))) return false;

  if (SOURCE_BLOCK_HINTS.some((p) => (source || "").toLowerCase().includes(p)))
    return false;

  if (looksLikeDevContent(title, desc)) return false;

  if (ENTERTAINMENT_BLOCK_HINTS.some((k) => tt.includes(k))) return false;

  const hasTicker = /\$[A-Z]{2,10}\b/.test(`${title || ""} ${desc || ""}`);
  const hasStrictAnchor = CRYPTO_ANCHORS_STRICT.some((k) => tt.includes(k));
  const hasBrandAnchor = CRYPTO_BRAND_ANCHORS.some((k) => tt.includes(k));

  if (!hasStrictAnchor && !hasBrandAnchor && !hasTicker) return false;

  const hasStrongCrypto = STRONG_CRYPTO_KEYS.some((k) => tt.includes(k));
  if (!hasStrongCrypto && !hasTicker) return false;

  if (!hasStrictAnchor && !hasTicker) {
    if (tt.includes("stock exchange") || tt.includes("exchange:")) return false;
  }

  if (NON_CRYPTO_FINANCE_BLOCK_HINTS.some((k) => tt.includes(k))) {
    if (!hasStrictAnchor && !hasTicker) return false;
  }

  const hasGeoCyber = GEO_CYBER_KEYS.some((k) => tt.includes(k));
  if (hasGeoCyber) return false;

  const hasCrimeScam = CRIME_SCAM_KEYS.some((k) => tt.includes(k));
  if (hasCrimeScam) return false;

  return true;
}

function softenRepeatedTickers(text, { maxDollarPerSymbol = 2 } = {}) {
  const counts = Object.create(null);

  return (text || "").replace(/\$([A-Z]{2,10})\b/g, (full, sym) => {
    const k = sym;
    counts[k] = (counts[k] || 0) + 1;

    if (counts[k] <= maxDollarPerSymbol) return full;
    return sym;
  });
}

function applyTickerTransform(text) {
  let s = normalizeWs(text || "");
  if (!s) return s;

  const existingTickerCount = (s.match(/\$[A-Z]{2,10}\b/g) || []).length;
  const cap = existingTickerCount >= 3;

  const ALWAYS_ALLOW = new Set(["$BTC", "$ETH", "$SOL", "$USDC", "$USDT"]);

  const ALTS = [
    "ACA",
    "ADA",
    "AEVO",
    "AGIX",
    "ALGO",
    "ALT",
    "APT",
    "AR",
    "ARB",
    "ARKM",
    "ATOM",
    "AVAX",
    "AXS",
    "BADGER",
    "BAL",
    "BAND",
    "BAT",
    "BEAM",
    "BGB",
    "BICO",
    "BLUR",
    "BNB",
    "BNT",
    "BONK",
    "BOME",
    "BTRST",
    "C98",
    "CELO",
    "CELR",
    "CFX",
    "CHZ",
    "CKB",
    "COMP",
    "CRV",
    "CTSI",
    "CVX",
    "DOGE",
    "DOT",
    "DYDX",
    "EGLD",
    "ENA",
    "ENS",
    "ETC",
    "FET",
    "FIL",
    "FLOW",
    "FLUX",
    "FTM",
    "GALA",
    "GAS",
    "GRT",
    "GMX",
    "HBAR",
    "HNT",
    "ICP",
    "ID",
    "IMX",
    "INJ",
    "IO",
    "IOTA",
    "JTO",
    "JUP",
    "KAS",
    "KAVA",
    "KEY",
    "KNC",
    "LDO",
    "LINK",
    "LPT",
    "LRC",
    "LTC",
    "MANA",
    "MKR",
    "NEAR",
    "OP",
    "ORDI",
    "PENDLE",
    "PEPE",
    "POL",
    "PYTH",
    "RAY",
    "RENDER",
    "RNDR",
    "RUNE",
    "SEI",
    "SNX",
    "SUI",
    "SUSHI",
    "TAO",
    "TIA",
    "TRX",
    "TON",
    "UNI",
    "WIF",
    "XLM",
    "XMR",
    "XRP",
    "ZEC",
    "ZK",
  ];

  const ALT_RE = new RegExp(`(?<!\\$)\\b(${ALTS.join("|")})\\b`, "g");

  const rules = [
    { re: /\bbitcoin\b/gi, rep: "$BTC" },
    { re: /\bethereum\b/gi, rep: "$ETH" },
    { re: /\bether\b/gi, rep: "$ETH" },
    { re: /\bsolana\b/gi, rep: "$SOL" },
    { re: /\bchainlink\b/gi, rep: "$LINK" },

    { re: /\busdc\b/gi, rep: "$USDC" },
    { re: /\busdt\b/gi, rep: "$USDT" },

    { re: /(?<!\$)\bBTC\b/g, rep: "$BTC" },
    { re: /(?<!\$)\bETH\b/g, rep: "$ETH" },
    { re: /(?<!\$)\bSOL\b/g, rep: "$SOL" },
    { re: /(?<!\$)\bLINK\b/g, rep: "$LINK" },
    { re: /(?<!\$)\bUSDC\b/g, rep: "$USDC" },
    { re: /(?<!\$)\bUSDT\b/g, rep: "$USDT" },

    { re: /\bton\b/gi, rep: "$TON" },
    { re: /(?<!\$)\bTON\b/g, rep: "$TON" },
  ];

  const before = s;

  for (const r of rules) {
    if (cap && !ALWAYS_ALLOW.has(r.rep) && !["$TON", "$LINK"].includes(r.rep))
      continue;
    s = s.replace(r.re, r.rep);
  }

  if (!cap) {
    s = s.replace(ALT_RE, (_m, sym) => `$${sym}`);
  }

  s = s.replace(/\ba\s+\$TON\s+of\b/gi, "a ton of");
  s = s.replace(/\bA\s+\$TON\s+of\b/g, "A ton of");

  s = s.replace(/\$\$+/g, "$");
  s = s.replace(/^(\$[A-Z]{2,10})\s*:\s+/g, "$1 ");

  s = softenRepeatedTickers(s, { maxDollarPerSymbol: 2 });

  if (s.length > before.length + 80) return before;
  return s;
}

function detectSignals(article) {
  const title = normalizeWs(article?.title || "");
  const desc = normalizeWs(article?.description || "");
  const url = normalizeWs(article?.url || "");
  const src = normalizeWs(article?.source?.name || "");

  const t = `${title} ${desc} ${src}`.toLowerCase();

  const hasNumbers = /\b\d{2,}(\.\d+)?\b/.test(t);
  const hasPct = /(\d+(\.\d+)?)\s*%/.test(t);
  const hasMoney =
    /\$\s?\d/.test(t) || /\b(billion|million|trillion|bn|m)\b/.test(t);

  const isBreakingish =
    t.includes("breaking") ||
    t.includes("just in") ||
    t.includes("now") ||
    t.includes("today") ||
    t.includes("minutes ago") ||
    t.includes("developing");

  const isUpdateish =
    t.includes("update") ||
    t.includes("latest") ||
    t.includes("record") ||
    t.includes("hits") ||
    t.includes("surged") ||
    t.includes("plunged") ||
    t.includes("all-time") ||
    t.includes("all time") ||
    t.includes("reaches") ||
    t.includes("reached");

  const isETF =
    t.includes("etf") ||
    t.includes("blackrock") ||
    t.includes("fidelity") ||
    t.includes("bitwise") ||
    t.includes("grayscale") ||
    t.includes("nyse") ||
    t.includes("listing") ||
    t.includes("registration") ||
    t.includes("approval") ||
    t.includes("approved");

  const isReg =
    t.includes("sec") ||
    t.includes("cftc") ||
    t.includes("doj") ||
    t.includes("treasury") ||
    t.includes("lawmakers") ||
    t.includes("bill") ||
    t.includes("regulation") ||
    t.includes("regulatory") ||
    t.includes("stablecoin") ||
    t.includes("compliance") ||
    t.includes("kyc") ||
    t.includes("aml") ||
    t.includes("debank") ||
    t.includes("bank secrecy act") ||
    t.includes("bsa") ||
    t.includes("mica") ||
    t.includes("esma");

  const isSecurity =
    t.includes("hack") ||
    t.includes("hacked") ||
    t.includes("exploit") ||
    t.includes("breach") ||
    t.includes("stolen") ||
    t.includes("drained") ||
    t.includes("vulnerability") ||
    t.includes("suspended") ||
    t.includes("halted");

  const isMarket =
    t.includes("liquidation") ||
    t.includes("liquidations") ||
    t.includes("open interest") ||
    t.includes("funding") ||
    t.includes("perps") ||
    t.includes("futures") ||
    t.includes("options") ||
    t.includes("short") ||
    t.includes("long") ||
    t.includes("volatility") ||
    t.includes("positioning") ||
    t.includes("leverage") ||
    t.includes("rate cut") ||
    t.includes("rate hike") ||
    t.includes("fed");

  const isFlows =
    t.includes("inflow") ||
    t.includes("outflow") ||
    t.includes("flows") ||
    t.includes("minted") ||
    t.includes("burned") ||
    t.includes("issuance") ||
    t.includes("redemption") ||
    t.includes("reserves") ||
    t.includes("m2") ||
    t.includes("money supply") ||
    t.includes("liquidity");

  const isOnchain =
    t.includes("on-chain") ||
    t.includes("onchain") ||
    t.includes("wallet") ||
    t.includes("addresses") ||
    t.includes("active address") ||
    t.includes("transactions") ||
    t.includes("tvl") ||
    t.includes("fees");

  const isAdoption =
    t.includes("adoption") ||
    t.includes("partnership") ||
    t.includes("partners with") ||
    t.includes("teams with") ||
    t.includes("integrates") ||
    t.includes("integration") ||
    t.includes("public company") ||
    t.includes("institutional") ||
    t.includes("treasury strategy") ||
    t.includes("treasury strategies");

  const isUS =
    t.includes("u.s.") ||
    t.includes("us ") ||
    t.includes("usa") ||
    t.includes("new york") ||
    t.includes("nyse") ||
    t.includes("congress") ||
    t.includes("senate");

  const isEU =
    t.includes("eu ") ||
    t.includes("europe") ||
    t.includes("mica") ||
    t.includes("esma") ||
    t.includes("european");

  const isAsia =
    t.includes("china") ||
    t.includes("hong kong") ||
    t.includes("japan") ||
    t.includes("korea") ||
    t.includes("singapore") ||
    t.includes("pakistan") ||
    t.includes("india");

  return {
    title,
    desc,
    url,
    src,
    t,
    hasNumbers,
    hasPct,
    hasMoney,
    isBreakingish,
    isUpdateish,
    isETF,
    isReg,
    isSecurity,
    isMarket,
    isFlows,
    isOnchain,
    isAdoption,
    isUS,
    isEU,
    isAsia,
  };
}

function buildPrefixFromArticle(article) {
  const s = detectSignals(article);
  const seedStr = s.url || s.title || s.src || "seed";

  let geo = "";
  const geoRoll = seedByte(seedStr, 9) % 6;
  if (geoRoll === 0) {
    if (s.isUS) geo = "🇺🇸 ";
    else if (s.isEU) geo = "🇪🇺 ";
    else if (s.isAsia) geo = "🌏 ";
  }

  const pools = [];

  if (s.isSecurity) pools.push(["SECURITY:", "ALERT:"]);
  if (s.isETF) pools.push(["ETF:", "LISTING:"]);
  if (s.isReg) pools.push(["REG:", "RULES:", "POLICY:"]);
  if (s.isMarket) pools.push(["MARKET:", "POSITIONING:", "DERIVS:"]);
  if (!s.isETF && s.isFlows) pools.push(["FLOWS:", "LIQUIDITY:", "SUPPLY:"]);
  if (s.isOnchain) pools.push(["ON-CHAIN:", "METRICS:", "NETWORK:"]);
  if (s.isAdoption) pools.push(["ADOPTION:", "PARTNERSHIP:", "INTEGRATION:"]);

  if (s.isBreakingish) pools.push(["JUST IN:", "BREAKING:", "NOW:"]);
  else if (s.isUpdateish) pools.push(["UPDATE:", "LATEST:", "DEVELOPING:"]);
  else if (s.hasNumbers && (s.hasPct || s.hasMoney))
    pools.push(["BIG:", "DATA:", "STATS:"]);
  else if (s.hasNumbers) pools.push(["DATA:", "STATS:"]);
  else pools.push(["HEADLINE:", "HEADLINE:", "UPDATE:", "HEADLINE:"]);

  const label = pickDeterministic(pools.flat(), seedStr, 0);

  const emojiMap = {
    "SECURITY:": "🚨 ",
    "ALERT:": "🚨 ",
    "ETF:": "🟠 ",
    "LISTING:": "🟠 ",
    "REG:": "⚖️ ",
    "RULES:": "📜 ",
    "POLICY:": "🏛️ ",
    "MARKET:": "📊 ",
    "POSITIONING:": "🧭 ",
    "DERIVS:": "📈 ",
    "FLOWS:": "💧 ",
    "LIQUIDITY:": "🏦 ",
    "SUPPLY:": "🧾 ",
    "ON-CHAIN:": "⛓️ ",
    "METRICS:": "📡 ",
    "NETWORK:": "🧩 ",
    "ADOPTION:": "🔥 ",
    "PARTNERSHIP:": "🤝 ",
    "INTEGRATION:": "🏗️ ",
    "JUST IN:": "⚡️ ",
    "BREAKING:": "🟠 ",
    "NOW:": "🚨 ",
    "UPDATE:": "🚨 ",
    "LATEST:": "🟡 ",
    "DEVELOPING:": "🔁 ",
    "BIG:": "🔥 ",
    "DATA:": "📌 ",
    "STATS:": "📍 ",
    "HEADLINE:": "🗞️ ",
  };

  const emoji = emojiMap[label] || "🗞️ ";
  return `${geo}${emoji}${label}`;
}

function addPrefixToTitle(prefix, title) {
  const t = normalizeWs(title || "");
  if (!t) return "";
  if (/^[A-Z]{2,}\s*:\s+/.test(t)) return t;
  if (/^[^a-zA-Z0-9]+\s*[A-Z]{2,}\s*:\s+/.test(t)) return t;
  return `${prefix} ${t}`;
}

function buildDirectTweetFromArticle(article) {
  const rawTitle = normalizeWs(article?.title || "");
  const rawDesc = article?.description || "";
  const url = normalizeWs(article?.url || "");
  const sourceLabel = extractSourceLabel(article);
  const cleanedDesc = cleanDescription(rawDesc);

  const ok = isCryptoRelevant({
    title: rawTitle,
    desc: cleanedDesc,
    source: sourceLabel,
    url,
  });
  if (!ok) return "";

  const prefix = buildPrefixFromArticle(article);

  let title = applyTickerTransform(rawTitle);

  const wordCount = (title.match(/[A-Za-z]{2,}/g) || []).length;
  if (wordCount > 40) return "";

  const titleLine = addPrefixToTitle(prefix, title);
  if (!titleLine) return "";

  const descTicked = applyTickerTransform(cleanedDesc);

  const description = takeCleanSentences(descTicked, 1);
  const hasDesc = description && !isJunkLine(description);

  const viaStyle = seedByte(url || rawTitle, 7) % 3;
  const sourceLine = sourceLabel
    ? viaStyle === 0
      ? `via ${sourceLabel}`
      : `— ${sourceLabel}`
    : "";

  const parts = [];
  parts.push(titleLine);
  if (hasDesc) parts.push("", description);
  if (sourceLine) parts.push("", sourceLine);

  let out = parts.join("\n").trim();
  if (!out) return "";
  const FAILSAFE_LIMIT = 280;

  if (out.length <= FAILSAFE_LIMIT) {
    if (out.length > MAX_POST_CHARS) return "";
    return out;
  }

  if (sourceLine) {
    const p1 = [];
    p1.push(titleLine);
    if (hasDesc) p1.push("", description);
    out = p1.join("\n").trim();

    if (out && out.length <= FAILSAFE_LIMIT) {
      if (out.length > MAX_POST_CHARS) return "";
      return out;
    }
  }

  out = titleLine.trim();
  if (out && out.length <= FAILSAFE_LIMIT) {
    if (out.length > MAX_POST_CHARS) return "";
    return out;
  }

  return "";
}

function buildFallbackSearchHints() {
  return [
    {
      q: "(bitcoin OR btc OR ethereum OR eth OR solana OR stablecoin OR usdc OR usdt OR defi OR on-chain OR blockchain OR crypto OR cryptocurrency OR etf OR coinbase OR binance OR kraken OR dex OR cex)",
      searchIn: "title,description",
    },
    {
      q: "(crypto OR cryptocurrency OR blockchain OR web3) AND (bitcoin OR btc OR ethereum OR eth OR stablecoin OR defi OR etf OR on-chain OR wallet OR staking)",
      searchIn: "title,description",
    },
    {
      q:
        "(bitcoin OR btc OR ethereum OR eth OR solana OR stablecoin OR usdc OR usdt OR defi OR blockchain OR crypto OR cryptocurrency OR etf OR coinbase OR binance OR kraken) " +
        ' -pypi -npm -package -packages -library -sdk -api -release -version -changelog -documentation -stock -"stock exchange" -golden -globes -diCaprio',
      searchIn: "title,description",
    },
  ];
}

module.exports = {
  normalizeWs,
  splitIntoSentences,
  cleanDescription,
  takeCleanSentences,
  extractSourceLabel,
  hostnameFromUrl,
  applyTickerTransform,
  buildPrefixFromArticle,
  addPrefixToTitle,
  buildDirectTweetFromArticle,
  buildFallbackSearchHints,
};
