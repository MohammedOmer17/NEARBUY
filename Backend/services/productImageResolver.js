const fs = require("node:fs");
const path = require("node:path");
const productImageMapping = require("../data/productImageMapping.json");

const PLACEHOLDER_IMAGE = "/images/product-placeholder.svg";
const LOCAL_PRODUCT_IMAGE_PREFIX = "/images/products/";
const PUBLIC_DIRECTORY = path.resolve(__dirname, "../public");

const normalize = (value) =>
  String(value || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const isUsableImage = (image) =>
  typeof image === "string" &&
  image.trim() !== "" &&
  !/product-placeholder\.svg/i.test(image);

const isSafeLocalProductImage = (image) => {
  if (typeof image !== "string" || !image.startsWith(LOCAL_PRODUCT_IMAGE_PREFIX)) {
    return false;
  }

  const segments = image.slice(1).split("/");
  return (
    !image.includes("\\") &&
    !image.includes("?") &&
    !image.includes("#") &&
    /\.(?:svg|png|jpe?g|webp)$/i.test(image) &&
    segments.every((segment) => segment && segment !== "." && segment !== "..")
  );
};

const localAssetExists = (image) => {
  if (!isSafeLocalProductImage(image)) return false;

  const assetPath = path.resolve(PUBLIC_DIRECTORY, image.slice(1));
  if (!assetPath.startsWith(`${PUBLIC_DIRECTORY}${path.sep}`)) return false;

  try {
    return fs.statSync(assetPath).isFile();
  } catch {
    return false;
  }
};

const getMappingEntries = (mapping) =>
  Object.values(mapping?.categories || {}).flatMap((entries) =>
    Array.isArray(entries) ? entries : []
  );

function findMappingEntry(product, mapping = productImageMapping) {
  const entries = getMappingEntries(mapping);
  const productId = String(product?.productId || "").trim();

  if (productId) {
    const idMatches = entries.filter((entry) => entry.productId === productId);
    if (idMatches.length === 1) return idMatches[0];
    if (idMatches.length > 1) return null;
  }

  const name = normalize(product?.name);
  if (!name) return null;

  let matches = entries.filter(
    (entry) =>
      normalize(entry.name) === name &&
      normalize(entry.brand) === normalize(product?.brand) &&
      normalize(entry.category) === normalize(product?.category)
  );

  const packSize = normalize(product?.packSize);
  if (packSize) {
    matches = matches.filter((entry) => normalize(entry.packSize) === packSize);
  }

  return matches.length === 1 ? matches[0] : null;
}

function resolveProductImage(product, mapping = productImageMapping, assetExists = localAssetExists) {
  const existingImage = typeof product?.image === "string" ? product.image.trim() : "";
  if (isUsableImage(existingImage)) return existingImage;

  const entry = findMappingEntry(product, mapping);
  if (isSafeLocalProductImage(entry?.image) && assetExists(entry.image)) return entry.image;

  return existingImage || PLACEHOLDER_IMAGE;
}

module.exports = {
  PLACEHOLDER_IMAGE,
  findMappingEntry,
  isSafeLocalProductImage,
  isUsableImage,
  resolveProductImage,
};
