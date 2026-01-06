const axios = require("axios");

function detectMimeType(contentType, url) {
    const ct = (contentType || "").toLowerCase();
    if (ct.includes("png")) return "image/png";
    if (ct.includes("jpeg") || ct.includes("jpg")) return "image/jpeg";
    if (ct.includes("webp")) return "image/webp";

    const u = (url || "").toLowerCase();
    if (u.endsWith(".png")) return "image/png";
    if (u.endsWith(".jpg") || u.endsWith(".jpeg")) return "image/jpeg";
    if (u.endsWith(".webp")) return "image/webp";

    return null;
}

async function downloadImageBuffer(imageUrl) {
    const res = await axios.get(imageUrl, {
        responseType: "arraybuffer",
        timeout: 20000,
        headers: { "User-Agent": "twitter-crypto-news-bot/1.0" },
    });

    const mimeType = detectMimeType(res.headers?.["content-type"], imageUrl);
    const buffer = Buffer.from(res.data);
    return { buffer, mimeType };
}

module.exports = { downloadImageBuffer };
