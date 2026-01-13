const crypto = require("crypto");

function normalizeWs(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function shorten(text, maxLen = 220) {
  const t = normalizeWs(text);
  if (!t) return "";
  if (t.length <= maxLen) return t;

  const cut = t.slice(0, Math.max(0, maxLen - 3));
  const lastSpace = cut.lastIndexOf(" ");
  const safe = lastSpace > 60 ? cut.slice(0, lastSpace) : cut;

  return safe.trimEnd() + "...";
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

const CORE_TAGS = ["#crypto", "#Bitcoin"];

const TAG_POOL = [
  // Macro / policy / economy
  "#Markets",
  "#Economy",
  "#MacroEconomics",
  "#GlobalMarkets",
  "#RiskOn",
  "#RiskOff",
  "#LiquidityConditions",
  "#Volatility",
  "#InterestRates",
  "#RateCuts",
  "#RateHikes",
  "#CPI",
  "#PPI",
  "#JobsReport",
  "#Unemployment",
  "#Recession",
  "#GDP",
  "#Treasury",
  "#Bonds",
  "#Dollar",
  "#DXY",
  "#Gold",
  "#Commodities",
  "#Oil",

  // Regulation / policy
  "#Policy",
  "#Legislation",
  "#CryptoPolicy",
  "#RegTech",
  "#MiCA",
  "#FATF",
  "#Sanctions",
  "#TaxPolicy",
  "#Taxation",
  "#Reporting",
  "#ConsumerProtection",
  "#InvestorProtection",
  "#MarketStructure",

  // Markets / trading
  "#PriceAction",
  "#Sentiment",
  "#OrderFlow",
  "#OpenInterest",
  "#FundingRates",
  "#Perpetuals",
  "#SpotMarket",
  "#Arbitrage",
  "#Spread",
  "#Slippage",
  "#Volume",
  "#VolumeProfile",
  "#Momentum",
  "#Breakout",
  "#SupportLevels",
  "#ResistanceLevels",
  "#Trend",
  "#MeanReversion",
  "#RiskManagement",
  "#PositionSizing",

  // On-chain / data
  "#OnChainAnalytics",
  "#BlockchainData",
  "#TokenFlows",
  "#ExchangeFlows",
  "#SupplyDynamics",
  "#Mempool",
  "#NetworkActivity",
  "#WalletActivity",
  "#HODL",
  "#RealizedCap",
  "#MVRV",
  "#NUPL",

  // Infrastructure / tech
  "#Infrastructure",
  "#Scaling",
  "#Rollups",
  "#ModularBlockchain",
  "#DataAvailability",
  "#Consensus",
  "#ProofOfStake",
  "#ProofOfWork",
  "#SmartContracts",
  "#EVM",
  "#Interoperability",
  "#Finality",
  "#MEV",
  "#AccountAbstraction",
  "#TokenStandards",

  // Security
  "#CyberSecurity",
  "#IncidentResponse",
  "#Audit",
  "#SmartContractAudit",
  "#Vulnerabilities",
  "#AttackVectors",
  "#KeyManagement",
  "#ColdStorage",
  "#MultiSig",
  "#MPC",
  "#Phishing",
  "#RugPulls",

  // DeFi / tokens
  "#Lending",
  "#Borrowing",
  "#Collateral",
  "#Liquidations",
  "#AMMs",
  "#DEXAggregators",
  "#Stablecoins",
  "#Payments",
  "#Remittances",
  "#RWAs",
  "#TokenizedAssets",
  "#TreasuryManagement",
  "#Restaking",

  // Ecosystem / adoption
  "#Adoption",
  "#Institutions",
  "#ETPs",
  "#SpotDemand",
  "#CustodySolutions",
  "#FinTech",
  "#Banking",
  "#AssetManagement",
  "#HedgeFunds",
  "#VentureCapital",
  "#Startups",
  "#Partnerships",
  "#Ecosystem",

  // Narratives
  "#Innovation",
  "#EmergingTech",
  "#DigitalAssets",
  "#TokenEconomics",
  "#GovernanceModels",
  "#DAOGovernance",
  "#Community",
  "#Builders",
  "#Roadmap",
  "#ProtocolUpgrades",

  // Media / format
  "#BreakingNews",
  "#Analysis",
  "#Research",
  "#WeeklyRecap",
  "#MarketUpdate",
  "#NewsUpdate",
  "#DeepDive",
  "#Explainer",
];

function uniq(arr) {
  return Array.from(new Set((arr || []).filter(Boolean)));
}

//*! TODO: Implement more advanced tag extraction using NLP or ML techniques

function extractTagsFromText(text) {
  const t = (normalizeWs(text) || "").toLowerCase();
  const out = [];

  const rules = [
    // Majors
    { tag: "#Bitcoin", keys: ["bitcoin", " btc", "xbt"] },
    { tag: "#BTC", keys: [" bitcoin", " btc", "xbt"] },
    { tag: "#Ethereum", keys: ["ethereum", " eth"] },
    { tag: "#ETH", keys: [" ethereum", " eth"] },
    { tag: "#Solana", keys: ["solana", " sol "] },
    { tag: "#XRP", keys: ["xrp", "ripple"] },
    { tag: "#BNB", keys: ["bnb", "binance coin"] },
    { tag: "#Dogecoin", keys: ["dogecoin", " doge"] },
    { tag: "#Litecoin", keys: ["litecoin", " ltc"] },
    { tag: "#Cardano", keys: ["cardano", " ada"] },
    { tag: "#Avalanche", keys: ["avalanche", " avax"] },
    { tag: "#Polkadot", keys: ["polkadot", " dot"] },
    { tag: "#Chainlink", keys: ["chainlink", " link"] },
    { tag: "#TRON", keys: ["tron", " trx"] },
    { tag: "#TRX", keys: [" tron", " trx"] },
    { tag: "#TON", keys: ["ton", " the open network", "telegram"] },
    { tag: "#NEAR", keys: ["near", " near protocol"] },
    { tag: "#Cosmos", keys: ["cosmos", " atom"] },
    { tag: "#ATOM", keys: [" cosmos", " atom"] },

    // General
    { tag: "#Crypto", keys: ["crypto", "cryptocurrency", "digital asset"] },
    { tag: "#altcoins", keys: ["altcoin", "altcoins"] },
    { tag: "#Blockchain", keys: ["blockchain", "distributed ledger"] },
    { tag: "#Web3", keys: ["web3", "web 3"] },
    { tag: "#CryptoNews", keys: ["breaking", "news", "reportedly"] },

    // DeFi / Onchain
    { tag: "#DeFi", keys: ["defi", "de-fi", "decentralized finance"] },
    { tag: "#OnChain", keys: ["on-chain", "onchain"] },
    { tag: "#OnchainData", keys: ["onchain data", "glassnode", "cryptoquant"] },
    { tag: "#Yield", keys: ["yield", "apy", "apr"] },
    { tag: "#YieldFarming", keys: ["yield farming", "farm", "farming"] },
    { tag: "#Liquidity", keys: ["liquidity", "liquidity pool", "lp tokens"] },
    { tag: "#Staking", keys: ["staking", "staked", "validator", "restaking"] },
    { tag: "#Oracles", keys: ["oracle", "oracles"] },
    { tag: "#Bridges", keys: ["bridge", "bridges", "cross-chain bridge"] },
    {
      tag: "#CrossChain",
      keys: ["cross-chain", "cross chain", "interoperability"],
    },
    { tag: "#DAOs", keys: ["dao", "daos"] },
    { tag: "#Governance", keys: ["governance", "vote", "voting", "proposal"] },

    // Exchanges / infra
    { tag: "#CEX", keys: ["centralized exchange", "cex"] },
    { tag: "#DEX", keys: ["dex", "decentralized exchange", "amm"] },
    { tag: "#Coinbase", keys: ["coinbase", "nasdaq: coin", " ticker coin"] },
    { tag: "#Binance", keys: ["binance", "cz", "changpeng"] },
    { tag: "#Kraken", keys: ["kraken"] },
    { tag: "#Wallet", keys: ["wallet", "metamask", "ledger", "trezor"] },
    { tag: "#Custody", keys: ["custody", "custodian"] },

    // L2 / scaling / ZK
    { tag: "#Layer2", keys: ["layer 2", "l2", "rollup", "optimistic rollup"] },
    { tag: "#Arbitrum", keys: ["arbitrum", " arb"] },
    { tag: "#Optimism", keys: ["optimism", " op "] },
    { tag: "#Base", keys: ["base network", " coinbase base", "base chain"] },
    { tag: "#Polygon", keys: ["polygon", " matic"] },
    { tag: "#zkSync", keys: ["zksync", " zk sync"] },
    { tag: "#Starknet", keys: ["starknet", " cairo"] },
    {
      tag: "#ZK",
      keys: ["zero-knowledge", "zero knowledge", "zkp", "zk proof"],
    },
    { tag: "#Privacy", keys: ["privacy", "mixer", "tornado", "monero"] },

    // Regulation / macro
    { tag: "#ETF", keys: ["etf", "spot etf"] },
    { tag: "#SEC", keys: ["sec", "securities and exchange commission"] },
    {
      tag: "#Regulation",
      keys: ["regulation", "regulatory", "lawmakers", "bill", "clarity act"],
    },
    { tag: "#Compliance", keys: ["compliance", "compliant"] },
    { tag: "#KYC", keys: ["kyc", "know your customer"] },
    { tag: "#AML", keys: ["aml", "anti-money laundering"] },
    { tag: "#Macro", keys: ["macro", "recession", "growth", "gdp"] },
    { tag: "#Fed", keys: ["fed", "fomc", "powell"] },
    {
      tag: "#Rates",
      keys: ["rates", "rate cut", "rate hike", "interest rate"],
    },
    { tag: "#Inflation", keys: ["inflation", "cpi"] },
    { tag: "#Gold", keys: ["gold", "xau"] },
    {
      tag: "#Institutional",
      keys: ["institutional", "hedge fund", "asset manager"],
    },
    { tag: "#BlackRock", keys: ["blackrock", "iblk"] },
    { tag: "#Grayscale", keys: ["grayscale", "gbtc", "ghei"] },

    // Trading / markets
    { tag: "#Trading", keys: ["trading", "trader", "trade"] },
    {
      tag: "#TechnicalAnalysis",
      keys: ["technical analysis", "ta", "chart", "support", "resistance"],
    },
    { tag: "#Futures", keys: ["futures", "perpetual", "perps"] },
    { tag: "#Options", keys: ["options", "calls", "puts"] },
    { tag: "#Derivatives", keys: ["derivatives", "open interest", "oi"] },
    { tag: "#Leverage", keys: ["leverage", "margin"] },
    { tag: "#Liquidation", keys: ["liquidation", "liquidations", "rekt"] },
    { tag: "#Whales", keys: ["whale", "whales"] },
    { tag: "#MarketCap", keys: ["market cap", "marketcap"] },

    // Security
    { tag: "#Security", keys: ["security", "secure"] },
    { tag: "#Hacks", keys: ["hack", "hacked", "hacker"] },
    { tag: "#Exploit", keys: ["exploit", "exploited", "vulnerability"] },
    { tag: "#BugBounty", keys: ["bug bounty", "bounty"] },

    // NFTs / metaverse / gaming
    { tag: "#NFT", keys: [" nft", "non-fungible"] },
    { tag: "#NFTs", keys: ["nfts", "collections"] },
    { tag: "#Metaverse", keys: ["metaverse"] },
    { tag: "#Gaming", keys: ["gaming", "game"] },
    { tag: "#GameFi", keys: ["gamefi"] },
    { tag: "#SocialFi", keys: ["socialfi"] },

    // Narratives
    { tag: "#RWA", keys: ["rwa", "real world assets", "tokenization"] },
    { tag: "#Tokenization", keys: ["tokenization", "tokenised", "tokenized"] },
    {
      tag: "#RealWorldAssets",
      keys: ["real world assets", "real-world assets"],
    },
    { tag: "#AI", keys: ["ai", "artificial intelligence"] },
    { tag: "#AICrypto", keys: ["ai crypto", "ai token"] },
    { tag: "#DePIN", keys: ["depin", "de-pin", "physical infrastructure"] },

    // Memes
    { tag: "#Memecoin", keys: ["memecoin", "meme coin"] },
    { tag: "#ShibaInu", keys: ["shiba", "shib"] },
    { tag: "#Pepe", keys: ["pepe"] },

    // Protocols (DeFi bluechips)
    { tag: "#Uniswap", keys: ["uniswap", " uni "] },
    { tag: "#Aave", keys: ["aave"] },
    { tag: "#MakerDAO", keys: ["makerdao", "maker", " dai "] },
    { tag: "#Compound", keys: ["compound", " comp "] },
    { tag: "#SushiSwap", keys: ["sushiswap", "sushi"] },
    { tag: "#Curve", keys: ["curve", " crv "] },

    // Launch / airdrops
    { tag: "#Airdrop", keys: ["airdrop", "air drop"] },
    { tag: "#Launchpad", keys: ["launchpad"] },
    { tag: "#IDO", keys: ["ido"] },
    { tag: "#IEO", keys: ["ieo"] },
    { tag: "#ICOs", keys: ["ico", "icos"] },
  ];

  for (const r of rules) {
    if (r.keys.some((k) => t.includes(k))) out.push(r.tag);
  }

  return uniq(out);
}

function pickRandomUnique(arr, count, seedStr = "") {
  const list = [...(arr || [])];
  if (list.length <= count) return list;

  const seed = crypto.createHash("sha256").update(String(seedStr)).digest();
  for (let i = list.length - 1; i > 0; i--) {
    const j = seed[i % seed.length] % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, count);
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

function buildHashtagsFromContent({
  title = "",
  description = "",
  url = "",
  total = 6,
} = {}) {
  const core = [...CORE_TAGS];

  const fromTextAll = extractTagsFromText(`${title} ${description}`);
  const fromText = fromTextAll.filter((x) => !core.includes(x));

  const needAfterCore = Math.max(0, total - core.length);
  const pickedFromText = fromText.slice(0, needAfterCore);

  const used = uniq([...core, ...pickedFromText]);
  const remaining = Math.max(0, total - used.length);

  let pickedFromPool = [];

  if (remaining > 0) {
    const poolCandidates = TAG_POOL.filter((x) => !used.includes(x));
    pickedFromPool = pickRandomUnique(
      poolCandidates,
      remaining,
      url || title || description
    );
  }

  const finalTags = uniq([...used, ...pickedFromPool]).slice(0, total);

  console.log("=== TAG DEBUG ===");
  console.log("Title:", title);
  console.log("From CORE:", core);
  console.log("From TEXT:", pickedFromText);
  console.log("From POOL:", pickedFromPool);
  console.log("FINAL TAGS:", finalTags);
  console.log("=================\n");

  return finalTags.join(" ");
}

function buildDirectTweetFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const rawDesc = article?.description || "";
  const description = takeCleanSentences(rawDesc, 2);
  const url = normalizeWs(article?.url || "");

  const hashtags = buildHashtagsFromContent({
    title,
    description,
    url,
    total: 6,
  });

  const sourceLabel = extractSourceLabel(article);

  const lines = [];
  if (title) lines.push(title);
  if (description) lines.push("", description);

  if (sourceLabel) lines.push("", `Source: ${sourceLabel}`);

  if (hashtags) lines.push("", hashtags);

  return lines.join("\n").trim();
}

module.exports = {
  normalizeWs,
  shorten,
  splitIntoSentences,
  cleanDescription,
  takeCleanSentences,
  extractTagsFromText,
  buildHashtagsFromContent,
  buildDirectTweetFromArticle,
  CORE_TAGS,
  TAG_POOL,
};
