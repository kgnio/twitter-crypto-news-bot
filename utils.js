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

function buildCryptoHashtagsTR(extra = []) {
  const baseTags = [
    "#kripto",
    "#Bitcoin",
    "#Ethereum",
    "#altcoin",
    "#btc",
    "#eth",
  ];
  return buildHashtags(baseTags, extra);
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

function buildTurkishTweetFromArticle(article) {
  const title = article?.title || "";
  const source = article?.source?.name || "";
  const url = article?.url || "";

  const body = shorten(
    `Güncel kripto haberi: ${title}\n\nKaynak: ${source}\n\nDetaylar: ${url}`,
    240
  );

  const extraTags = extractExtraCryptoTags(title);
  const hashtags = buildCryptoHashtagsTR(extraTags);

  return shorten(`${body}\n\n${hashtags}`, 280);
}

function buildDirectTweetFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const description = takeSentences(article?.description || "", 3);
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(`${title} ${description}`);
  const hashtags = buildCryptoHashtagsEN(extraTags);

  const fixedParts = `Source: ${source}\n\nLink: ${url}\n\n${hashtags}`;
  const prefix = "Crypto news update:";

  const base = description
    ? `${prefix} ${title}\n\n${description}`
    : `${prefix} ${title}`;

  const maxBaseLen = 280 - `\n\n${fixedParts}`.length;
  const safeBase = shorten(base, Math.max(120, maxBaseLen));

  return shorten(`${safeBase}\n\n${fixedParts}`, 280);
}

function buildDirectThreadFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const description = normalizeWs(article?.description || "");
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(`${title} ${description}`);
  const hashtags = buildCryptoHashtagsEN(extraTags);

  const part1 = `📰 ${title}`.trim();

  const sentences = splitIntoSentences(description);
  const descParts = sentences.length
    ? packSentencesIntoParts("🧾 ", sentences, 280)
    : [];

  const footer = `🔗 ${url}\n\n🏷️ Source: ${source}\n\n🧩 ${hashtags}`.trim();

  return [part1, ...descParts, footer].filter(Boolean);
}

function buildTurkishThreadFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(title);
  const hashtags = buildCryptoHashtagsTR(extraTags);

  const part1 = `📰 ${title}`.trim();
  const part2 = `🔗 ${url}\n\n🏷️ Kaynak: ${source}\n\n🧩 ${hashtags}`.trim();

  return [part1, part2].filter(Boolean);
}

module.exports = {
  shorten,
  buildCryptoHashtagsTR,
  buildCryptoHashtagsEN,
  buildTurkishTweetFromArticle,
  buildDirectTweetFromArticle,
  buildDirectThreadFromArticle,
  buildTurkishThreadFromArticle,
  normalizeWs,
  takeSentences,
  extractExtraCryptoTags,
};
