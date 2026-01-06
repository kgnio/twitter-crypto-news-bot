const { TwitterApi } = require("twitter-api-v2");

function createTwitterClient() {
  return new TwitterApi({
    appKey: process.env.TWITTER_API_KEY,
    appSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessSecret: process.env.TWITTER_ACCESS_SECRET,
  });
}

async function postTweet(text) {
  const client = createTwitterClient();
  const rwClient = client.readWrite;
  return await rwClient.v2.tweet(text);
}

module.exports = { createTwitterClient, postTweet };
