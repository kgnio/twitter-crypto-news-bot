const axios = require("axios");

function normalizeContentType(ct) {
  return (ct || "").split(";")[0].trim().toLowerCase();
}

function detectMimeType(contentType, url) {
  const ct = normalizeContentType(contentType);

  if (ct === "image/png") return "image/png";
  if (ct === "image/jpeg" || ct === "image/jpg") return "image/jpeg";
  if (ct === "image/webp") return "image/webp";

  // Twitter does NOT accept AVIF for upload via v1 media endpoint
  if (ct === "image/avif") return null;

  const u = (url || "").toLowerCase();
  if (u.endsWith(".png")) return "image/png";
  if (u.endsWith(".jpg") || u.endsWith(".jpeg")) return "image/jpeg";
  if (u.endsWith(".webp")) return "image/webp";

  return null;
}

function isRetryable(err) {
  const code = err?.code;
  const status = err?.response?.status;
  return (
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "EAI_AGAIN" ||
    status === 429 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

async function downloadOnce(imageUrl) {
  return await axios.get(imageUrl, {
    responseType: "arraybuffer",
    timeout: 20000,
    maxRedirects: 5,
    headers: {
      // Keep it simple: prefer formats Twitter accepts
      Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8,*/*;q=0.5",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
      Referer: "https://www.google.com/",
    },
    validateStatus: (s) => s >= 200 && s < 300,
  });
}

async function downloadImageBuffer(imageUrl) {
  let lastErr = null;

  for (let i = 0; i < 2; i++) {
    try {
      const res = await downloadOnce(imageUrl);

      const mimeType = detectMimeType(res.headers?.["content-type"], imageUrl);
      if (!mimeType) {
        return { buffer: Buffer.from(res.data), mimeType: null };
      }

      return { buffer: Buffer.from(res.data), mimeType };
    } catch (err) {
      lastErr = err;

      const status = err?.response?.status;
      if (status === 403 || status === 404) break; // no point retrying

      if (!isRetryable(err) || i === 1) break;
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  throw lastErr;
}

module.exports = { downloadImageBuffer };
