function shorten(text, maxLen = 220) {
  if (!text) return "";
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

function buildCryptoHashtags(extra = []) {
  const baseTags = [
    "#kripto",
    "#Bitcoin",
    "#Ethereum",
    "#altcoin",
    "#btc",
    "#eth",
  ];
  const unique = Array.from(new Set([...baseTags, ...extra]));
  return unique.join(" ");
}

function buildTurkishTweetFromArticle(article) {
  const title = article?.title || "";
  const source = article?.source?.name || "";
  const url = article?.url || "";

  const body = shorten(
    `Güncel kripto haberi: ${title}\n\nKaynak: ${source}\n\nDetaylar: ${url}`,
    240
  );

  const extraTags = [];
  const lower = title.toLowerCase();
  if (lower.includes("bitcoin")) extraTags.push("#Bitcoin");
  if (lower.includes("ethereum")) extraTags.push("#Ethereum");
  if (lower.includes("solana")) extraTags.push("#Solana");
  if (lower.includes("bnb")) extraTags.push("#BNB");

  const hashtags = buildCryptoHashtags(extraTags);
  return shorten(`${body}\n\n${hashtags}`, 280);
}

function buildDirectTweetFromArticle(article) {
  const title = article?.title || "";
  const source = article?.source?.name || "";
  const url = article?.url || "";

  const body = shorten(
    `Crypto news update: ${title}\n\nSource: ${source}\n\nLink: ${url}`,
    240
  );

  const extraTags = [];
  const lower = title.toLowerCase();
  if (lower.includes("bitcoin")) extraTags.push("#Bitcoin");
  if (lower.includes("ethereum")) extraTags.push("#Ethereum");
  if (lower.includes("solana")) extraTags.push("#Solana");
  if (lower.includes("bnb")) extraTags.push("#BNB");

  const hashtags = buildCryptoHashtags(extraTags);
  return shorten(`${body}\n\n${hashtags}`, 280);
}

module.exports = {
  shorten,
  buildCryptoHashtags,
  buildTurkishTweetFromArticle,
  buildDirectTweetFromArticle,
};
