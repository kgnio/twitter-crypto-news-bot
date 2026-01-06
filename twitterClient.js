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

async function uploadImage(buffer, mimeType) {
  const client = createTwitterClient();
  const rwClient = client.readWrite;

  const type = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  return await rwClient.v1.uploadMedia(buffer, { type });
}

module.exports = { createTwitterClient, postTweet, uploadImage };
