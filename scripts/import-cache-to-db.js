require("dotenv").config();

const fs = require("fs");
const path = require("path");

const mongoose = require("mongoose");
const { connectDb } = require("../src/db/db");
const TweetLog = require("../src/models/TweetLog");
const BotState = require("../src/models/BotState");

const CACHE_PATH =
  process.env.TWEET_CACHE_PATH ||
  path.join(__dirname, "..", "data", ".tweet-cache.json");

function readJson(p) {
  const raw = fs.readFileSync(p, "utf8");
  return JSON.parse(raw);
}

function asMs(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function upsertInsertOnly(doc, filter) {
  try {
    await TweetLog.updateOne(filter, { $setOnInsert: doc }, { upsert: true });
    return { ok: true };
  } catch (e) {
    if (e?.code === 11000) return { ok: true, dup: true };
    return { ok: false, err: e };
  }
}

async function main() {
  if (!fs.existsSync(CACHE_PATH)) {
    console.error("[import] cache file not found:", CACHE_PATH);
    process.exitCode = 1;
    return;
  }

  const cache = readJson(CACHE_PATH);

  const tweetedUrls = cache?.tweetedUrls || {};
  const tweetedHashes = cache?.tweetedHashes || {};
  const rateLimitedUntilRaw = asMs(cache?.rateLimitedUntil);

  await connectDb();
  const tsToUrl = new Map();
  const tsToHash = new Map();

  for (const [url, tsRaw] of Object.entries(tweetedUrls)) {
    const ts = asMs(tsRaw);
    if (!url || !ts) continue;
    if (!tsToUrl.has(ts)) tsToUrl.set(ts, url);
  }

  for (const [hash, tsRaw] of Object.entries(tweetedHashes)) {
    const ts = asMs(tsRaw);
    if (!hash || !ts) continue;
    if (!tsToHash.has(ts)) tsToHash.set(ts, hash);
  }

  const allTs = new Set([...tsToUrl.keys(), ...tsToHash.keys()]);

  let insertedOrExists = 0;
  let dupes = 0;
  let errors = 0;

  for (const ts of allTs) {
    const url = tsToUrl.get(ts) || null;
    const hash = tsToHash.get(ts) || null;
    const doc = {
      url: url || undefined,
      hash: hash || undefined,
      status: "posted",
      postedAt: new Date(ts),
    };
    const filter = url ? { url } : { hash };

    const r = await upsertInsertOnly(doc, filter);
    if (r.ok) {
      insertedOrExists++;
      if (r.dup) dupes++;
    } else {
      errors++;
      console.error("[import] error:", r.err?.message || r.err);
    }
  }
  const rateLimitedUntil =
    rateLimitedUntilRaw && rateLimitedUntilRaw > Date.now()
      ? rateLimitedUntilRaw
      : null;

  await BotState.updateOne(
    { key: "rateLimitedUntil" },
    { $set: { num: rateLimitedUntil, updatedAt: new Date() } },
    { upsert: true },
  );

  console.log("[import] done.");
  console.log("[import] insertedOrExists:", insertedOrExists);
  console.log("[import] dupes:", dupes);
  console.log("[import] errors:", errors);
  console.log("[import] rateLimitedUntil:", rateLimitedUntil);

  process.exitCode = errors ? 1 : 0;
}

main()
  .catch((e) => {
    console.error("[import] fatal:", e?.message || e);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (mongoose.connection?.readyState === 1) {
        await mongoose.disconnect();
      }
    } catch {}
  });
