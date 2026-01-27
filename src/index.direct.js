require("dotenv").config();
const crypto = require("crypto");
const mongoose = require("mongoose");
const { fetchCryptoNews } = require("../src/services/newsService");
const { buildDirectTweetFromArticle } = require("../src/utils/utils");
const { postTweet, uploadImage } = require("../src/services/twitterClient");
const { downloadImageBuffer } = require("../src/services/mediaService");
const {
  hasTweetedUrl,
  hasTweetedHash,
  markTweeted,
  getRateLimitedUntil,
  setRateLimitedUntil,
  clearRateLimitedUntil,
} = require("../src/cache/tweetCache");

const PREVIEW_ONLY =
  process.argv.includes("--dry-run") ||
  process.argv.includes("--preview") ||
  process.env.PREVIEW_ONLY === "1";

const PREVIEW_CHECK_IMAGE =
  process.argv.includes("--check-image") ||
  process.env.PREVIEW_CHECK_IMAGE === "1";

function getArg(name) {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.split("=").slice(1).join("=") : null;
}

const SLOT = (getArg("slot") || process.env.SLOT || "EU_OPEN").toUpperCase();

function hashText(text) {
  return crypto
    .createHash("sha256")
    .update(text || "", "utf8")
    .digest("hex");
}

function pickImageUrl(article) {
  return article?.urlToImage || null;
}

function getXErrorStatus(err) {
  return err?.data?.status || err?.code || err?.response?.status || null;
}

function logError(err) {
  const isAxios = !!err?.isAxiosError;
  console.error("Error:", {
    message: err?.message,
    isAxiosError: isAxios,
    status: err?.response?.status,
    url: err?.config?.url,
    method: err?.config?.method,
    data: err?.data,
    title: err?.data?.title,
    detail: err?.data?.detail,
    rateLimit: err?.rateLimit,
  });
}

function isXRateLimit(err) {
  const s = getXErrorStatus(err);
  const remaining =
    err?.rateLimit?.day?.remaining ?? err?.rateLimit?.userDay?.remaining;
  return s === 429 || remaining === 0;
}

function isXDuplicate(err) {
  const s = getXErrorStatus(err);
  const detail = (err?.data?.detail || "").toLowerCase();
  return s === 403 && detail.includes("duplicate");
}

async function main() {
  try {
    console.log("Bot started (direct single-post mode). Slot:", SLOT);

    const now = Date.now();
    const lockedUntil = await getRateLimitedUntil();

    if (lockedUntil && now < lockedUntil) {
      const d = new Date(lockedUntil).toISOString();
      console.log(`Rate limit lock active. Skipping until: ${d}`);
      return;
    }
    if (lockedUntil && now >= lockedUntil) {
      await clearRateLimitedUntil();
    }

    if (PREVIEW_ONLY) {
      console.log("Preview mode: ON (no tweets will be posted).");
    }

    const articles = await fetchCryptoNews(90, { slot: SLOT });
    if (!articles.length) {
      console.log("No articles found.");
      return;
    }

    const badImageUrls = new Set();

    for (const a of articles) {
      if (!a?.title || !a?.url) continue;

      if (await hasTweetedUrl(a.url)) continue;

      const imageUrl = pickImageUrl(a);

      if (!imageUrl && !PREVIEW_ONLY) {
        continue;
      }

      if (imageUrl && badImageUrls.has(imageUrl)) continue;

      const tweetText = buildDirectTweetFromArticle(a);
      if (!tweetText) continue;

      const h = hashText(tweetText);

      if (await hasTweetedHash(h)) {
        await markTweeted({
          url: a.url,
          hash: h,
          slot: SLOT,
          status: "duplicate",
          title: a.title,
          source: a?.source?.name,
          imageUrl: imageUrl || null,
          text: tweetText,
          postedAt: Date.now(),
        });
        continue;
      }

      let mediaId = null;

      if (!PREVIEW_ONLY || PREVIEW_CHECK_IMAGE) {
        try {
          const { buffer, mimeType } = await downloadImageBuffer(imageUrl);

          if (!mimeType) {
            console.log("Skipped: unsupported image type:", imageUrl);
            continue;
          }

          if (!PREVIEW_ONLY) {
            mediaId = await uploadImage(buffer, mimeType);
          } else {
            console.log(
              "Preview: image looks downloadable. mimeType:",
              mimeType,
            );
          }
        } catch (imgErr) {
          const status = imgErr?.response?.status;
          if (status === 404 || status === 403) badImageUrls.add(imageUrl);

          console.log("Skipped: image download/upload failed.");
          logError(imgErr);
          continue;
        }
      } else {
        console.log("Preview: skipping image download.");
      }

      try {
        console.log("Posting tweet:\n", tweetText);

        if (PREVIEW_ONLY) {
          console.log("\n=== TWEET PREVIEW (no post) ===\n");
          console.log(`Length: ${(tweetText || "").length} chars`);
          console.log(tweetText);
          console.log();

          await markTweeted({
            url: a.url,
            hash: h,
            slot: SLOT,
            status: "posted",
            title: a.title,
            source: a?.source?.name,
            imageUrl: imageUrl || null,
            text: tweetText,
            postedAt: Date.now(),
          });

          console.log("Preview done.");
          return;
        }

        if (!mediaId) {
          console.log("Skipped: no mediaId available (image required).");
          continue;
        }

        const res = await postTweet(tweetText, [mediaId]);
        console.log("Tweet posted. ID:", res?.data?.id);

        await markTweeted({
          url: a.url,
          hash: h,
          tweetId: res?.data?.id,
          slot: SLOT,
          status: "posted",
          title: a.title,
          source: a?.source?.name,
          imageUrl: imageUrl || null,
          text: tweetText,
          mediaIds: [mediaId],
          postedAt: Date.now(),
        });

        console.log("Done.");
        return;
      } catch (postErr) {
        if (isXRateLimit(postErr)) {
          const resetSec =
            postErr?.rateLimit?.day?.reset ??
            postErr?.rateLimit?.userDay?.reset ??
            null;

          let untilMs;
          if (resetSec) {
            untilMs = Number(resetSec) * 1000;
          } else {
            const d = new Date();
            const utcY = d.getUTCFullYear();
            const utcM = d.getUTCMonth();
            const utcD = d.getUTCDate();
            untilMs = Date.UTC(utcY, utcM, utcD + 1, 0, 10, 0);
          }

          await setRateLimitedUntil(untilMs);

          console.log(
            `Stopped: rate limit reached. Locking bot until ${new Date(
              untilMs,
            ).toISOString()}`,
          );
          logError(postErr);
          return;
        }

        if (isXDuplicate(postErr)) {
          console.log("Skipped: duplicate content blocked by X.");

          await markTweeted({
            url: a.url,
            hash: h,
            slot: SLOT,
            status: "duplicate",
            title: a.title,
            source: a?.source?.name,
            imageUrl: imageUrl || null,
            text: tweetText,
            error: {
              message: postErr?.message,
              code: postErr?.code,
              status: String(getXErrorStatus(postErr) || ""),
              detail: postErr?.data?.detail,
              raw: postErr?.data || null,
            },
            postedAt: Date.now(),
          });

          logError(postErr);
          continue;
        }

        console.log("Stopped: posting failed.");
        logError(postErr);
        return;
      }
    }

    console.log("No new content found to tweet (with downloadable image).");
  } catch (err) {
    logError(err);
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    logError(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (mongoose.connection?.readyState === 1) {
        await mongoose.disconnect();
      }
    } catch {}
  });
