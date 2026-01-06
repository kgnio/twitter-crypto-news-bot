const fs = require("fs");
const path = require("path");

const CACHE_PATH = path.join(__dirname, ".tweeted.json");

function readCache() {
  try {
    const raw = fs.readFileSync(CACHE_PATH, "utf8");
    const data = JSON.parse(raw);

    if (!Array.isArray(data)) return [];

    if (data.length && typeof data[0] === "string") {
      return data.map((url) => ({ url, hash: null, at: Date.now() }));
    }

    return data
      .map((x) => ({
        url: typeof x?.url === "string" ? x.url : null,
        hash: typeof x?.hash === "string" ? x.hash : null,
        at: typeof x?.at === "number" ? x.at : Date.now(),
      }))
      .filter((x) => x.url || x.hash);
  } catch {
    return [];
  }
}

function writeCache(items) {
  const sliced = items.slice(0, 500);
  fs.writeFileSync(CACHE_PATH, JSON.stringify(sliced, null, 2));
}

function hasTweetedUrl(url) {
  if (!url) return false;
  const cache = readCache();
  return cache.some((x) => x.url === url);
}

function hasTweetedHash(hash) {
  if (!hash) return false;
  const cache = readCache();
  return cache.some((x) => x.hash === hash);
}

function markTweeted({ url, hash }) {
  if (!url && !hash) return;

  const cache = readCache();

  const filtered = cache.filter(
    (x) => (url ? x.url !== url : true) && (hash ? x.hash !== hash : true)
  );

  const next = [
    { url: url || null, hash: hash || null, at: Date.now() },
    ...filtered,
  ];
  writeCache(next);
}

module.exports = { hasTweetedUrl, hasTweetedHash, markTweeted };
