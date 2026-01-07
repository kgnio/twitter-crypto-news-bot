const { TwitterApi } = require("twitter-api-v2");

function createTwitterClient() {
  return new TwitterApi({
    appKey: process.env.TWITTER_API_KEY,
    appSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessSecret: process.env.TWITTER_ACCESS_SECRET,
  });
}

function getRwClient(client) {
  if (typeof client.readWrite === "function") return client.readWrite();
  if (client.readWrite) return client.readWrite;
  return client;
}

async function postTweet(text, mediaIds) {
  const client = createTwitterClient();
  const rwClient = getRwClient(client);

  const payload =
    Array.isArray(mediaIds) && mediaIds.length
      ? { text, media: { media_ids: mediaIds } }
      : { text };

  return await rwClient.v2.tweet(payload);
}

async function postThread(parts, mediaIdsForFirst) {
  const client = createTwitterClient();
  const rwClient = getRwClient(client);

  const clean = (parts || []).map((x) => (x || "").trim()).filter(Boolean);
  if (!clean.length) throw new Error("Thread is empty.");

  const firstPayload =
    Array.isArray(mediaIdsForFirst) && mediaIdsForFirst.length
      ? { text: clean[0], media: { media_ids: mediaIdsForFirst } }
      : { text: clean[0] };

  const first = await rwClient.v2.tweet(firstPayload);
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
  const rwClient = getRwClient(client);

  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mimeType)) {
    throw Object.assign(new Error("Unsupported mime type for upload."), {
      data: { mimeType },
    });
  }

  return await rwClient.v1.uploadMedia(buffer, { mimeType });
}

module.exports = { createTwitterClient, postTweet, postThread, uploadImage };
