require("dotenv").config();
const crypto = require("crypto");
const { fetchCryptoNews } = require("./newsService");
const { buildDirectThreadFromArticle } = require("./utils");
const { postThread, uploadImage } = require("./twitterClient");
const { downloadImageBuffer } = require("./mediaService");
const { hasTweetedUrl, hasTweetedHash, markTweeted } = require("./tweetCache");

const PREVIEW_ONLY =
  process.argv.includes("--dry-run") ||
  process.argv.includes("--preview") ||
  process.env.PREVIEW_ONLY === "1";

const PREVIEW_CHECK_IMAGE =
  process.argv.includes("--check-image") ||
  process.env.PREVIEW_CHECK_IMAGE === "1";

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
    console.log("Bot started (direct mode).");

    if (PREVIEW_ONLY) {
      console.log("Preview mode: ON (no tweets will be posted).");
    }

    const articles = await fetchCryptoNews(90);
    if (!articles.length) {
      console.log("No articles found.");
      return;
    }

    const badImageUrls = new Set();

    for (const a of articles) {
      if (!a?.title || !a?.url) continue;
      if (hasTweetedUrl(a.url)) continue;

      const imageUrl = pickImageUrl(a);
      if (!imageUrl) continue;
      if (badImageUrls.has(imageUrl)) continue;

      const parts = buildDirectThreadFromArticle(a);
      const threadTextForHash = parts.join("\n\n");
      const h = hashText(threadTextForHash);

      if (hasTweetedHash(h)) {
        markTweeted({ url: a.url, hash: h });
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
              mimeType
            );
          }
        } catch (imgErr) {
          const status = imgErr?.response?.status;

          if (status === 404 || status === 403) {
            badImageUrls.add(imageUrl);
          }

          console.log("Skipped: image download/upload failed.");
          logError(imgErr);
          continue;
        }
      } else {
        console.log("Preview: skipping image download.");
      }

      try {
        console.log("Posting thread:\n", threadTextForHash);

        if (PREVIEW_ONLY) {
          console.log("\n=== THREAD PREVIEW (no post) ===\n");
          parts.forEach((p, i) => {
            const len = (p || "").length;
            console.log(`--- Part ${i + 1} (${len} chars) ---`);
            console.log(p);
            console.log();
          });
          markTweeted({ url: a.url, hash: h });
          console.log("Preview done.");
          return;
        }

        if (!mediaId) {
          console.log("Skipped: no mediaId available (image required).");
          continue;
        }

        const res = await postThread(parts, [mediaId]);
        console.log("Thread posted. First tweet ID:", res?.data?.id);

        markTweeted({ url: a.url, hash: h });
        console.log("Done.");
        return;
      } catch (postErr) {
        if (isXRateLimit(postErr)) {
          console.log("Stopped: rate limit reached for today.");
          logError(postErr);
          return;
        }

        if (isXDuplicate(postErr)) {
          console.log("Skipped: duplicate content blocked by X.");
          markTweeted({ url: a.url, hash: h });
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

main();
