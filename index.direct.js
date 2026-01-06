require("dotenv").config();
const crypto = require("crypto");
const { fetchCryptoNews } = require("./newsService");
const { buildDirectTweetFromArticle } = require("./utils");
const { postTweet, uploadImage } = require("./twitterClient");
const { downloadImageBuffer } = require("./mediaService");
const { hasTweetedUrl, hasTweetedHash, markTweeted } = require("./tweetCache");

function hashText(text) {
  return crypto.createHash("sha256").update(text || "", "utf8").digest("hex");
}

function pickImageUrl(article) {
  return article?.urlToImage || null;
}

async function main() {
  try {
    console.log("Bot started (direct mode).");

    const articles = await fetchCryptoNews(25);
    if (!articles.length) {
      console.log("No articles found.");
      return;
    }

    let picked = null;

    for (const a of articles) {
      if (!a?.title || !a?.url) continue;
      if (hasTweetedUrl(a.url)) continue;

      const imageUrl = pickImageUrl(a);
      if (!imageUrl) continue;

      const tweetText = buildDirectTweetFromArticle(a);
      const h = hashText(tweetText);

      if (hasTweetedHash(h)) {
        markTweeted({ url: a.url, hash: h });
        continue;
      }

      picked = { article: a, tweetText, hash: h, imageUrl };
      break;
    }

    if (!picked) {
      console.log("No new content found to tweet (with image).");
      return;
    }

    const { buffer, mimeType } = await downloadImageBuffer(picked.imageUrl);
    if (!mimeType) {
      console.log("Skipped: unsupported image type.");
      return;
    }

    const mediaId = await uploadImage(buffer, mimeType);

    console.log("Posting tweet:\n", picked.tweetText);
    const res = await postTweet(picked.tweetText, [mediaId]);
    console.log("Tweet posted. ID:", res?.data?.id);

    markTweeted({ url: picked.article.url, hash: picked.hash });

    console.log("Done.");
  } catch (err) {
    console.error("Error:", {
      message: err?.message,
      code: err?.code,
      data: err?.data,
      title: err?.data?.title,
      detail: err?.data?.detail,
      type: err?.data?.type,
      rateLimit: err?.rateLimit,
    });
    process.exitCode = 1;
  }
}

main();
