const test = require("node:test");
const assert = require("node:assert/strict");
const {
  findMappingEntry,
  resolveProductImage,
} = require("../services/productImageResolver");

const mapping = {
  categories: {
    staples: [
      {
        productId: "rice-1",
        name: "Sona Masoori Rice",
        brand: "",
        category: "Rice",
        packSize: "1 kg",
        image: "/images/products/rice/sona-masoori-rice.svg",
      },
      {
        productId: "rice-2",
        name: "Basmati Rice",
        brand: "Example Brand",
        category: "Rice",
        packSize: "1 kg",
        image: "/images/products/rice/example-brand-basmati-rice.svg",
      },
    ],
  },
};

test("resolves only a unique exact local mapping, normalizing case and spaces", () => {
  const product = {
    name: "  sona   MASOORI rice ",
    brand: "",
    category: "Rice",
    packSize: "1 kg",
    image: "/images/product-placeholder.svg",
  };
  assert.equal(
    resolveProductImage(product, mapping, () => true),
    "/images/products/rice/sona-masoori-rice.svg"
  );
  assert.equal(
    resolveProductImage(product, mapping, () => false),
    "/images/product-placeholder.svg"
  );
});

test("preserves an existing valid image instead of replacing it with a mapping", () => {
  assert.equal(
    resolveProductImage({
      productId: "rice-1",
      image: "https://images.example.test/verified.jpg",
    }, mapping),
    "https://images.example.test/verified.jpg"
  );
});

test("resolves a branded image only for the exact brand and pack size", () => {
  assert.equal(
    resolveProductImage({
      name: "Basmati Rice",
      brand: "Example Brand",
      category: "Rice",
      packSize: "1 kg",
      image: "/images/product-placeholder.svg",
    }, mapping, () => true),
    "/images/products/rice/example-brand-basmati-rice.svg"
  );
});

test("does not use another product's image for a branded or ambiguous match", () => {
  assert.equal(
    resolveProductImage({
      name: "Basmati Rice",
      brand: "Different Brand",
      category: "Rice",
      packSize: "1 kg",
      image: "/images/product-placeholder.svg",
    }, mapping, () => true),
    "/images/product-placeholder.svg"
  );

  const ambiguous = {
    categories: {
      one: [
        { name: "Toor Dal", brand: "", category: "Dals", image: "/images/products/dals/a.svg" },
        { name: "Toor Dal", brand: "", category: "Dals", image: "/images/products/dals/b.svg" },
      ],
    },
  };
  assert.equal(
    findMappingEntry({ name: "Toor Dal", brand: "", category: "Dals" }, ambiguous),
    null
  );
});

test("rejects external and traversal paths in local mappings", () => {
  const unsafe = {
    categories: {
      staples: [{
        productId: "unsafe",
        name: "Rice",
        brand: "",
        category: "Rice",
        image: "/images/products/../product-placeholder.svg",
      }],
    },
  };
  assert.equal(
    resolveProductImage({
      productId: "unsafe",
      image: "/images/product-placeholder.svg",
    }, unsafe),
    "/images/product-placeholder.svg"
  );
});
