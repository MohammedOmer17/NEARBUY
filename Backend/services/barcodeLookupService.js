const Shop = require("../models/ShopModel");
const ShopProduct = require("../models/ShopProduct");
const { CanonicalProduct, identityPart } = require("../models/CanonicalProduct");
const { isApprovedImageUrl, importApprovedImageUrl } = require("./imageKitService");

const BROWSER_FORMAT_MAP = {
  ean_13: "EAN_13",
  upc_a: "UPC_A",
  ean_8: "EAN_8",
  qr_code: "QR",
};

const allowedUnits = new Set(["kg", "g", "ltr", "ml", "packet", "piece"]);

function normalizeBarcode(rawCode) {
  if (typeof rawCode !== "string" && typeof rawCode !== "number") {
    return { valid: false, message: "Barcode must be a string or number" };
  }

  const raw = String(rawCode).trim();
  if (!raw) return { valid: false, message: "Barcode is required" };

  if (!/^[\d\s\-]+$/.test(raw)) {
    return { valid: false, message: "Numeric barcode contains unsupported characters" };
  }

  const digits = raw.replace(/[\s\-]/g, "");
  if (!/^\d+$/.test(digits)) {
    return { valid: false, message: "Barcode must contain digits only" };
  }

  let format;
  if (digits.length === 13) format = "EAN_13";
  else if (digits.length === 12) format = "UPC_A";
  else if (digits.length === 8) format = "EAN_8";
  else {
    return {
      valid: false,
      message: "Invalid barcode length. Supported lengths are EAN-13 (13 digits), UPC-A (12 digits), and EAN-8 (8 digits)",
    };
  }

  if (!validateCheckDigit(digits)) {
    return { valid: false, format, message: `Invalid ${format.replace("_", "-")} check digit` };
  }

  return { valid: true, barcode: digits, format };
}

function validateCheckDigit(digits) {
  const checkIndex = digits.length - 1;
  const checkDigit = Number(digits[checkIndex]);
  const body = digits.slice(0, checkIndex);
  let sum = 0;

  if (digits.length === 12 || digits.length === 8) {
    for (let index = 0; index < body.length; index += 1) {
      const weight = digits.length === 12
        ? (index % 2 === 0 ? 3 : 1)
        : (index % 2 === 0 ? 3 : 1);
      sum += Number(body[index]) * weight;
    }
  } else {
    for (let index = 0; index < body.length; index += 1) {
      sum += Number(body[index]) * (index % 2 === 0 ? 1 : 3);
    }
  }

  const calculated = (10 - (sum % 10)) % 10;
  return calculated === checkDigit;
}

function mapBarcodeFormat(browserFormat) {
  if (!browserFormat) return "UNKNOWN";
  return BROWSER_FORMAT_MAP[String(browserFormat).toLowerCase()] || "UNKNOWN";
}

function inferUnit(product) {
  const quantityText = [
    product?.quantity,
    product?.product_quantity,
    product?.product_quantity_unit,
  ].filter((value) => value !== undefined && value !== null).join(" ").trim();
  const match = String(quantityText).match(/([\d.,]+)\s*(kg|kilogram|kilograms|g|gram|grams|l|ltr|litre|liter|litres|liters|ml|millilitre|milliliter|millilitres|milliliters)\b/i);
  if (!match) return "";

  const amount = Number(match[1].replace(/,/g, ""));
  const unit = match[2].toLowerCase();
  if (unit === "kg" || unit === "kilogram" || unit === "kilograms") return "kg";
  if (unit === "g" || unit === "gram" || unit === "grams") return "g";
  if (unit === "l" || unit === "ltr" || unit.startsWith("liter") || unit.startsWith("litre")) return "ltr";
  if (unit.startsWith("ml") || unit.startsWith("millil")) return "ml";
  if (!Number.isFinite(amount)) return "";
  return "";
}

function normalizePackSize(product) {
  const values = [product?.quantity, product?.product_quantity];
  for (const value of values) {
    const text = String(value || "").trim();
    if (text) return text.replace(/\s+/g, " ");
  }
  return "";
}

function normalizeOpenFoodFactsProduct(product) {
  const unit = inferUnit(product);
  return {
    name: String(product?.product_name || product?.product_name_en || "").trim(),
    brand: String(product?.brands || "").split(",")[0].trim(),
    category: String(product?.categories || "").split(",")[0].trim(),
    unit,
    packSize: normalizePackSize(product),
    image: String(product?.image_front_url || product?.image_url || "").trim(),
  };
}

async function lookupOpenFoodFacts(barcode, fetchImpl = global.fetch, options = {}) {
  const timeoutMs = options.timeoutMs || 6000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent":
            process.env.OPEN_FOOD_FACTS_USER_AGENT ||
            options.userAgent ||
            "NearBuy/1.0",
        },
        signal: controller.signal,
      }
    );

    if (response.status === 429 || response.status >= 500) {
      return {
        kind: "upstream_error",
        status: 502,
        message: "Open Food Facts is temporarily unavailable. You can continue with manual entry.",
      };
    }
    if (response.status !== 200) {
      if (response.status === 404) return { kind: "not_found" };
      return {
        kind: "upstream_error",
        status: 502,
        message: "External barcode lookup is temporarily unavailable. You can continue with manual entry.",
      };
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      return {
        kind: "upstream_error",
        status: 502,
        message: "Open Food Facts returned an invalid response. You can continue with manual entry.",
      };
    }

    if (!payload || payload.status === 0 || !payload.product) {
      return { kind: "not_found" };
    }

    const draft = normalizeOpenFoodFactsProduct(payload.product);
    if (draft.image && (!isApprovedImageUrl(draft.image))) draft.image = "";

    return { kind: "found", draft };
  } catch (error) {
    if (error?.name === "AbortError") {
      return {
        kind: "upstream_error",
        status: 502,
        message: "Open Food Facts lookup timed out. You can continue with manual entry.",
      };
    }
    return {
      kind: "upstream_error",
      status: 502,
      message: "Open Food Facts is temporarily unavailable. You can continue with manual entry.",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function lookupBarcode({ ownerId, code, format, qrPayload }, dependencies = {}) {
  const models = {
    Shop,
    ShopProduct,
    CanonicalProduct,
    ...dependencies.models,
  };

  let normalized;
  if (format === "QR" || (qrPayload && !/^\d+$/.test(String(code || "")))) {
    const originalPayload = String(qrPayload || code || "");
    const extracted = /^\d+$/.test(originalPayload) ? normalizeBarcode(originalPayload) : null;
    if (!extracted?.valid) {
      return {
        found: false,
        source: "none",
        barcode: null,
        barcodeFormat: "QR",
        qrPayload: originalPayload,
        draft: null,
        message: "This QR payload is unsupported for a verified product barcode. Use manual entry.",
      };
    }
    normalized = extracted;
  } else {
    normalized = normalizeBarcode(code);
  }

  if (!normalized.valid) {
    const error = new Error(normalized.message);
    error.status = 400;
    throw error;
  }

  const ownerShop = await models.Shop.findOne({ owner: ownerId }).select("_id");
  if (!ownerShop) {
    const error = new Error("Shop not found for this owner");
    error.status = 404;
    throw error;
  }

  const shopMatch = await models.ShopProduct.findOne({
    shop: ownerShop._id,
    barcode: normalized.barcode,
  }).populate("canonicalProduct");

  if (shopMatch) {
    return {
      found: true,
      source: "shop",
      existingShopProductId: String(shopMatch._id),
      canonicalProductId: shopMatch.canonicalProduct?._id
        ? String(shopMatch.canonicalProduct._id)
        : shopMatch.canonicalProduct
          ? String(shopMatch.canonicalProduct)
          : null,
      barcode: normalized.barcode,
      barcodeFormat: normalized.format,
      draft: {
        name: shopMatch.canonicalProduct?.name || shopMatch.name,
        brand: shopMatch.canonicalProduct?.brand || shopMatch.brand,
        category: shopMatch.canonicalProduct?.category || shopMatch.category,
        unit: shopMatch.canonicalProduct?.unit || shopMatch.unit,
        packSize: shopMatch.canonicalProduct?.packSize || shopMatch.packSize,
        image: shopMatch.canonicalProduct?.image || shopMatch.image,
        price: shopMatch.price,
        quantity: shopMatch.quantity,
      },
    };
  }

  const canonicalMatches = await models.CanonicalProduct.find({
    barcode: normalized.barcode,
    isActive: { $ne: false },
  }).limit(2);

  if (canonicalMatches.length > 1) {
    return {
      found: false,
      source: "ambiguous",
      barcode: normalized.barcode,
      barcodeFormat: normalized.format,
      draft: null,
      message: "Multiple catalogue products match this barcode. Resolve the product manually.",
    };
  }

  if (canonicalMatches.length === 1) {
    const canonical = canonicalMatches[0];
    return {
      found: true,
      source: "canonical",
      canonicalProductId: String(canonical._id),
      barcode: normalized.barcode,
      barcodeFormat: normalized.format,
      draft: {
        name: canonical.name,
        brand: canonical.brand,
        category: canonical.category,
        unit: canonical.unit,
        packSize: canonical.packSize,
        image: canonical.image,
      },
    };
  }

  const external = await lookupOpenFoodFacts(
    normalized.barcode,
    dependencies.fetchImpl || global.fetch,
    dependencies
  );

  if (external.kind === "upstream_error") {
    const error = new Error(external.message);
    error.status = external.status;
    throw error;
  }
  if (external.kind === "found") {
    if (external.draft.image) {
      const importedImage = await importApprovedImageUrl(
        external.draft.image,
        dependencies.fetchImpl || global.fetch
      );
      if (importedImage) external.draft.image = importedImage;
    }
    return {
      found: true,
      source: "openfoodfacts",
      barcode: normalized.barcode,
      barcodeFormat: normalized.format,
      draft: external.draft,
    };
  }

  return {
    found: false,
    source: "none",
    barcode: normalized.barcode,
    barcodeFormat: normalized.format,
    draft: null,
  };
}

module.exports = {
  normalizeBarcode,
  validateCheckDigit,
  mapBarcodeFormat,
  inferUnit,
  normalizeOpenFoodFactsProduct,
  lookupOpenFoodFacts,
  lookupBarcode,
};
