const fs = require("fs");
const path = require("path");

const CACHE_PATH =
  process.env.TWEET_CACHE_PATH || path.join(__dirname, ".tweet-cache.json");

let state = {
  tweetedUrls: {},
  tweetedHashes: {},
  rateLimitedUntil: null,
};

let loaded = false;

function safeReadJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeWriteJson(filePath, obj) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), "utf8");
  } catch (e) {
    console.error("[tweetCache] write failed:", e?.message || e);
  }
}

function loadCache() {
  if (loaded) return state;
  const fromDisk = safeReadJson(CACHE_PATH);
  if (fromDisk && typeof fromDisk === "object") {
    state = {
      tweetedUrls: fromDisk.tweetedUrls || {},
      tweetedHashes: fromDisk.tweetedHashes || {},
      rateLimitedUntil: fromDisk.rateLimitedUntil ?? null,
    };
  }
  loaded = true;
  return state;
}

function saveCache() {
  if (!loaded) loadCache();
  safeWriteJson(CACHE_PATH, state);
}

function hasTweetedUrl(url) {
  loadCache();
  return !!state.tweetedUrls[url];
}

function hasTweetedHash(hash) {
  loadCache();
  return !!state.tweetedHashes[hash];
}

function markTweeted({ url, hash }) {
  loadCache();
  const ts = Date.now();
  if (url) state.tweetedUrls[url] = ts;
  if (hash) state.tweetedHashes[hash] = ts;
  saveCache();
}

function getRateLimitedUntil() {
  loadCache();
  const v = state.rateLimitedUntil;
  return typeof v === "number" ? v : null;
}

function setRateLimitedUntil(untilMs) {
  loadCache();
  state.rateLimitedUntil = Number(untilMs) || null;
  saveCache();
}

function clearRateLimitedUntil() {
  loadCache();
  state.rateLimitedUntil = null;
  saveCache();
}

module.exports = {
  loadCache,
  hasTweetedUrl,
  hasTweetedHash,
  markTweeted,
  getRateLimitedUntil,
  setRateLimitedUntil,
  clearRateLimitedUntil,
};
