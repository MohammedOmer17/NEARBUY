const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeBarcode,
  lookupBarcode,
  normalizeOpenFoodFactsProduct,
} = require("../services/barcodeLookupService");

test("normalizes and validates supported numeric barcodes", () => {
  assert.deepEqual(normalizeBarcode("012345678905"), {
    valid: true,
    barcode: "012345678905",
    format: "UPC_A",
  });
  assert.equal(normalizeBarcode("012345678905").barcode, "012345678905");
  assert.equal(normalizeBarcode("4006381333931").valid, true);
  assert.equal(normalizeBarcode("96385074").valid, true);
  assert.equal(normalizeBarcode("123").valid, false);
  assert.equal(normalizeBarcode("4006381333932").valid, false);
});

test("normalizes Open Food Facts fields without guessing unsupported units", () => {
  const draft = normalizeOpenFoodFactsProduct({
    product_name_en: "Test Product",
    brands: "Test Brand",
    categories: "Snacks, Packaged",
    quantity: "500 g",
    image_front_url: "https://example.com/front.jpg",
    image_url: "https://example.com/product.jpg",
  });
  assert.equal(draft.name, "Test Product");
  assert.equal(draft.brand, "Test Brand");
  assert.equal(draft.category, "Snacks");
  assert.equal(draft.unit, "g");
  assert.equal(draft.packSize, "500 g");
  assert.equal(draft.image, "https://example.com/front.jpg");
});

test("lookup prioritizes an existing shop listing", async () => {
  const shopId = "shop-1";
  const models = {
    Shop: { findOne: () => ({ select: async () => ({ _id: shopId }) }) },
    ShopProduct: {
      findOne: () => ({
        populate: async () => ({
          _id: "listing-1",
          name: "Local Product",
          brand: "Local Brand",
          category: "Grocery",
          unit: "piece",
          packSize: "1 piece",
          image: "/images/product-placeholder.svg",
          price: 20,
          quantity: 5,
          canonicalProduct: { _id: "canonical-1", name: "Canonical Product" },
        }),
      }),
    },
  };

  const result = await lookupBarcode(
    { ownerId: "owner-1", code: "4006381333931" },
    { models }
  );
  assert.equal(result.source, "shop");
  assert.equal(result.existingShopProductId, "listing-1");
  assert.equal(result.draft.name, "Canonical Product");
});

test("QR URL and plain text payloads are unsupported", async () => {
  const resultUrl = await lookupBarcode({
    ownerId: "owner-1",
    code: "https://example.com/product/123",
    format: "QR",
    qrPayload: "https://example.com/product/123",
  }, {
    models: {
      Shop: { findOne: () => ({ select: async () => ({ _id: "shop-1" }) }) },
    },
  });
  assert.equal(resultUrl.source, "none");
  assert.equal(resultUrl.barcodeFormat, "QR");
  assert.equal(resultUrl.qrPayload, "https://example.com/product/123");

  const resultText = await lookupBarcode({
    ownerId: "owner-1",
    code: "plain-text-product",
    format: "QR",
    qrPayload: "plain-text-product",
  });
  assert.equal(resultText.source, "none");
});
