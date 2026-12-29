const crypto = require("node:crypto");

function getAuthParameters() {
  if (!process.env.IMAGEKIT_PUBLIC_KEY || !process.env.IMAGEKIT_PRIVATE_KEY) {
    const error = new Error("ImageKit upload is not configured");
    error.status = 503;
    throw error;
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expire = Math.floor(Date.now() / 1000) + 600;
  const signature = crypto
    .createHash("sha1")
    .update(`${token}${expire}${process.env.IMAGEKIT_PRIVATE_KEY}`)
    .digest("hex");

  return {
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
    token,
    expire,
    signature,
  };
}

function isApprovedImageUrl(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return false;
    if (!url.hostname || url.hostname === "localhost" || url.hostname === "127.0.0.1") return false;
    if (url.hostname === "::1") return false;
    if (["0.0.0.0", "10.0.0.1"].includes(url.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function importApprovedImageUrl(imageUrl, fetchImpl = global.fetch) {
  if (!isApprovedImageUrl(imageUrl)) return null;
  if (!process.env.IMAGEKIT_PRIVATE_KEY || !process.env.IMAGEKIT_PUBLIC_KEY) return null;

  try {
    const response = await fetchImpl(imageUrl, {
      redirect: "follow",
      headers: { Accept: "image/jpeg,image/png,image/webp,image/gif" },
    });
    if (!response.ok || !isApprovedImageUrl(response.url || imageUrl)) return null;

    const contentType = String(response.headers.get("content-type") || "").toLowerCase();
    if (!/^image\/(?:jpeg|png|webp|gif)$/.test(contentType)) return null;
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > 5 * 1024 * 1024) return null;

    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) return null;

    const form = new FormData();
    form.append("file", new Blob([bytes], { type: contentType }), "nearbuy-product");
    form.append("fileName", "nearbuy-product");
    form.append("publicKey", process.env.IMAGEKIT_PUBLIC_KEY);
    form.append("folder", "/nearbuy/products");

    const upload = await fetchImpl("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${process.env.IMAGEKIT_PRIVATE_KEY}:`).toString("base64")}`,
      },
      body: form,
    });
    if (!upload.ok) return null;
    const payload = await upload.json();
    return payload?.url || null;
  } catch {
    return null;
  }
}

module.exports = { getAuthParameters, isApprovedImageUrl, importApprovedImageUrl };
