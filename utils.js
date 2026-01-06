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
  const baseTags = ["#kripto", "#Bitcoin", "#Ethereum", "#altcoin", "#btc", "#eth"];
  return buildHashtags(baseTags, extra);
}

function buildCryptoHashtagsEN(extra = []) {
  const baseTags = ["#crypto", "#Bitcoin", "#Ethereum", "#altcoins", "#BTC", "#ETH"];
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

function takeSentences(text, count = 3) {
  const cleaned = normalizeWs(text)
    .replace(/•/g, ". ")
    .replace(/(\r\n|\n|\r)+/g, ". ")
    .trim();

  if (!cleaned) return "";

  const parts = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.slice(0, Math.min(Math.max(1, count), 3)).join(" ");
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

  const base = description ? `${prefix} ${title}\n\n${description}` : `${prefix} ${title}`;

  const maxBaseLen = 280 - (`\n\n${fixedParts}`).length;
  const safeBase = shorten(base, Math.max(120, maxBaseLen));

  return shorten(`${safeBase}\n\n${fixedParts}`, 280);
}

function buildDirectThreadFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const description = takeSentences(article?.description || "", 3);
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(`${title} ${description}`);
  const hashtags = buildCryptoHashtagsEN(extraTags);

  const part1 = `📰 ${title}`;
  const part2 = description ? `🧾 ${description}` : "";
  const part3 = `🔗 ${url}\n\n🏷️ Source: ${source}\n\n🧩 ${hashtags}`;

  return [part1, part2, part3].filter(Boolean);
}

function buildTurkishThreadFromArticle(article) {
  const title = normalizeWs(article?.title || "");
  const source = normalizeWs(article?.source?.name || "");
  const url = normalizeWs(article?.url || "");

  const extraTags = extractExtraCryptoTags(title);
  const hashtags = buildCryptoHashtagsTR(extraTags);

  const part1 = `📰 ${title}`;
  const part2 = `🔗 ${url}\n\n🏷️ Kaynak: ${source}\n\n🧩 ${hashtags}`;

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
