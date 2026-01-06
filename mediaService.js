const axios = require("axios");

function sniffMimeFromBuffer(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";

    if (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
    )
        return "image/png";

    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
        return "image/webp";

    if (buf.toString("ascii", 0, 3) === "GIF") return "image/gif";

    return null;
}

function detectMimeType(contentType) {
    const ct = (contentType || "").toLowerCase();
    if (ct.includes("image/jpeg") || ct.includes("image/jpg")) return "image/jpeg";
    if (ct.includes("image/png")) return "image/png";
    if (ct.includes("image/webp")) return "image/webp";
    if (ct.includes("image/gif")) return "image/gif";
    return null;
}

async function downloadImageBuffer(imageUrl) {
    const res = await axios.get(imageUrl, {
        responseType: "arraybuffer",
        timeout: 20000,
        maxRedirects: 5,
        headers: {
            "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
            Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        },
    });

    const buffer = Buffer.from(res.data);

    const mimeFromHeader = detectMimeType(res.headers?.["content-type"]);
    const mimeFromSniff = sniffMimeFromBuffer(buffer);
    const mimeType = mimeFromSniff || mimeFromHeader;

    return { buffer, mimeType };
}

module.exports = { downloadImageBuffer };
