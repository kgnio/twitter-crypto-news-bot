const { connectDb } = require("../db/db");
const TweetLog = require("../models/TweetLog");
const BotState = require("../models/BotState");

async function ensureDb() {
  await connectDb();
}

async function hasTweetedUrl(url) {
  if (!url) return false;
  await ensureDb();
  const exists = await TweetLog.exists({ url });
  return !!exists;
}

async function hasTweetedHash(hash) {
  if (!hash) return false;
  await ensureDb();
  const exists = await TweetLog.exists({ hash });
  return !!exists;
}

async function markTweeted(payload) {
  await ensureDb();
  const {
    url,
    hash,
    tweetId,
    slot,
    status = "posted",
    title,
    source,
    imageUrl,
    text,
    mediaIds,
    error,
    postedAt,
  } = payload || {};

  const doc = {
    url: url || undefined,
    hash: hash || undefined,
    tweetId,
    slot,
    status,
    title,
    source,
    imageUrl,
    text,
    mediaIds: Array.isArray(mediaIds) ? mediaIds : [],
    error: error || undefined,
    postedAt: postedAt ? new Date(postedAt) : new Date(),
  };

  try {
    if (url) {
      await TweetLog.updateOne({ url }, { $set: doc }, { upsert: true });
      return;
    }
    if (hash) {
      await TweetLog.updateOne({ hash }, { $set: doc }, { upsert: true });
      return;
    }
    await TweetLog.create(doc);
  } catch (e) {
    if (e?.code === 11000) return;
    throw e;
  }
}

async function getRateLimitedUntil() {
  await ensureDb();
  const row = await BotState.findOne({ key: "rateLimitedUntil" }).lean();
  const v = row?.num;
  return typeof v === "number" ? v : null;
}

async function setRateLimitedUntil(untilMs) {
  await ensureDb();
  const n = Number(untilMs);
  await BotState.updateOne(
    { key: "rateLimitedUntil" },
    { $set: { num: Number.isFinite(n) ? n : null, updatedAt: new Date() } },
    { upsert: true },
  );
}

async function clearRateLimitedUntil() {
  await ensureDb();
  await BotState.updateOne(
    { key: "rateLimitedUntil" },
    { $set: { num: null, updatedAt: new Date() } },
    { upsert: true },
  );
}

module.exports = {
  hasTweetedUrl,
  hasTweetedHash,
  markTweeted,
  getRateLimitedUntil,
  setRateLimitedUntil,
  clearRateLimitedUntil,
};
