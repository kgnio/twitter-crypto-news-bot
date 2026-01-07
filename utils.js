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

function buildHashtags(baseTags, extra = []) {
  const unique = Array.from(new Set([...(baseTags || []), ...(extra || [])]));
  return unique.join(" ");
}

function buildCryptoHashtagsEN(extra = []) {
  const baseTags = [
    "#crypto",
    "#Bitcoin",
    "#Ethereum",
    "#altcoins",
    "#BTC",
    "#ETH",
  ];
  return buildHashtags(baseTags, extra);
}

function extractExtraCryptoTags(text) {
  const t = (text || "").toLowerCase();
  const extraTags = [];
  if (t.includes("bitcoin")) extraTags.push("#Bitcoin");
  if (t.includes("ethereum")) extraTags.push("#Ethereum");
  if (t.includes("solana")) extraTags.push("#Solana");
  if (t.includes("bnb")) extraTags.push("#BNB");
  return extraTags;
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

function packSentencesIntoParts(prefix, sentences, maxLen = 280) {
  const parts = [];
  let current = prefix;

  for (const sentence of sentences) {
    const candidate =
      current === prefix ? `${current}${sentence}` : `${current} ${sentence}`;

    if (candidate.length <= maxLen) {
      current = candidate;
      continue;
    }

    if (current.trim().length > prefix.trim().length) {
      parts.push(current.trim());
      current = prefix;
    }

    const single = `${prefix}${sentence}`.trim();
    if (single.length <= maxLen) {
      current = single;
      continue;
    }

    const safe = shorten(single, maxLen);
    parts.push(safe);
    current = prefix;
  }

  if (current.trim().length > prefix.trim().length) {
    parts.push(current.trim());
  }

  return parts;
}

function takeSentences(text, count = 3) {
  const s = splitIntoSentences(text);
  return s.slice(0, Math.min(Math.max(1, count), 3)).join(" ");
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

  return out.replace(/\s*\u2026\s*$/g, "").replace(/\s*\.\.\.\s*$/g, "").trim();
}


function buildDirectTweetFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const description = normalizeWs(article?.description || "");
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(`${title} ${description}`);
  const hashtags = buildCryptoHashtagsEN(extraTags);

  const lines = [];

  if (title) lines.push(title);
  if (description) lines.push("", description);

  if (url) lines.push("", url);

  if (source && url) lines.push("", `${source}: ${url}`);
  else if (source) lines.push("", source);

  if (hashtags) lines.push("", hashtags);

  return lines.join("\n").trim();
}



function buildDirectThreadFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const description = normalizeWs(article?.description || "");
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(`${title} ${description}`);
  const hashtags = buildCryptoHashtagsEN(extraTags);

  const part1 = `${title}`.trim();

  const sentences = splitIntoSentences(description);
  const descParts = sentences.length
    ? packSentencesIntoParts(" ", sentences, 280)
    : [];

  const footer = ` ${url}\n\nSource: ${source}\n\n ${hashtags}`.trim();

  return [part1, ...descParts, footer].filter(Boolean);
}

module.exports = {
  normalizeWs,
  shorten,
  buildCryptoHashtagsEN,
  extractExtraCryptoTags,
  splitIntoSentences,
  packSentencesIntoParts,
  takeSentences,
  buildDirectTweetFromArticle,
  buildDirectThreadFromArticle,
};
