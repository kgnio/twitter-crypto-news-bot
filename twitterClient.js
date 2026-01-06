const { TwitterApi } = require("twitter-api-v2");

function createTwitterClient() {
  return new TwitterApi({
    appKey: process.env.TWITTER_API_KEY,
    appSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessSecret: process.env.TWITTER_ACCESS_SECRET,
  });
}

async function postTweet(text, mediaIds) {
  const client = createTwitterClient();
  const rwClient = client.readWrite;

  if (Array.isArray(mediaIds) && mediaIds.length) {
    return await rwClient.v2.tweet({ text, media: { media_ids: mediaIds } });
  }

  return await rwClient.v2.tweet(text);
}

async function postThread(parts, mediaIdsForFirst) {
  const client = createTwitterClient();
  const rwClient = client.readWrite;

  const clean = (parts || []).map((x) => (x || "").trim()).filter(Boolean);
  if (!clean.length) throw new Error("Thread is empty.");

  let first;
  if (Array.isArray(mediaIdsForFirst) && mediaIdsForFirst.length) {
    first = await rwClient.v2.tweet({
      text: clean[0],
      media: { media_ids: mediaIdsForFirst },
    });
  } else {
    first = await rwClient.v2.tweet(clean[0]);
  }

  let lastId = first.data.id;

  for (let i = 1; i < clean.length; i++) {
    const r = await rwClient.v2.tweet({
      text: clean[i],
      reply: { in_reply_to_tweet_id: lastId },
    });
    lastId = r.data.id;
  }

  return first;
}

async function uploadImage(buffer, mimeType) {
  const client = createTwitterClient();
  const rwClient = client.readWrite;

  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mimeType)) {
    throw Object.assign(new Error("Unsupported mime type for upload."), {
      data: { mimeType },
    });
  }

  return await rwClient.v1.uploadMedia(buffer, { mimeType });
}

module.exports = { createTwitterClient, postTweet, postThread, uploadImage };
