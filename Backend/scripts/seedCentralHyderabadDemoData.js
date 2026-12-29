#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");

const envFilePath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envFilePath)) {
  process.loadEnvFile(envFilePath);
}

const connectToDb = require("../db/db");
const ShopOwner = require("../models/ShopOwnerModel");
const Shop = require("../models/ShopModel");
const ShopProduct = require("../models/ShopProduct");
const { extractIndianPincode } = require("../utils/pincode");
const {
  CanonicalProduct,
  computeProductIdentityKey,
  identityPart,
} = require("../models/CanonicalProduct");
const { CANONICAL_PRODUCTS } = require("./data/kiranaProducts");
const { resolveProductImage } = require("../services/productImageResolver");
const {
  CENTRAL_HYDERABAD_DEMO_SHOPS,
  DEMO_PRODUCT_NAMES,
} = require("./data/centralHyderabadDemoShops");

const OWNER_EMAIL = (index) => `shop${String(index + 1).padStart(2, "0")}@nearbuy.demo`;
const OWNER_NAME = (index) => `NEARBUY DEMO SHOP OWNER ${String(index + 1).padStart(2, "0")}`;
const DEMO_PRICE_VARIATION_CENTER = 7;
const phonePattern = /^\+?[\d\s().-]+$/;

const normalizeIdentity = (value) =>
  String(value || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ");

function getTargetUri() {
  const uri = process.env.SEED_TEST_DATA_MONGODB_URI || process.env.MONGODB_URI;
  if (!uri || typeof uri !== "string") {
    throw new Error("Set SEED_TEST_DATA_MONGODB_URI or MONGODB_URI before running this seed.");
  }
  if (process.env.NODE_ENV === "production" || /production|prod-live/i.test(uri)) {
    throw new Error("Refusing to seed a production database.");
  }
  return uri;
}

function getApplyCredentials() {
  const password = process.env.SEED_CENTRAL_DEMO_OWNER_PASSWORD;
  if (!password) {
    throw new Error("Set SEED_CENTRAL_DEMO_OWNER_PASSWORD before applying the seed.");
  }

  let phones;
  try {
    phones = JSON.parse(process.env.SEED_CENTRAL_DEMO_OWNER_PHONES || "");
  } catch {
    throw new Error("SEED_CENTRAL_DEMO_OWNER_PHONES must be a JSON array of 8 test-only phone values.");
  }

  if (!Array.isArray(phones) || phones.length !== CENTRAL_HYDERABAD_DEMO_SHOPS.length) {
    throw new Error("SEED_CENTRAL_DEMO_OWNER_PHONES must contain exactly 8 values in shop order.");
  }

  const normalizedPhones = phones.map((phone) => String(phone || "").trim());
  if (
    normalizedPhones.some((phone) => !phone || !phonePattern.test(phone) || !/\d/.test(phone)) ||
    new Set(normalizedPhones).size !== normalizedPhones.length
  ) {
    throw new Error("Owner phone values must be non-empty, valid, and unique.");
  }

  return { password, phones: normalizedPhones };
}

function getSeedProducts() {
  const productsByName = new Map(CANONICAL_PRODUCTS.map((product) => [product.name, product]));
  const products = DEMO_PRODUCT_NAMES.map((name) => productsByName.get(name));
  const missingNames = DEMO_PRODUCT_NAMES.filter((_, index) => !products[index]);
  if (missingNames.length > 0) {
    throw new Error(`Missing selected products from the source catalogue: ${missingNames.join(", ")}`);
  }
  return products;
}

function calculateShopPrice(basePrice, shopIndex) {
  const variationRate = (shopIndex - DEMO_PRICE_VARIATION_CENTER) * 0.004;
  return Math.max(1, Math.round(Number(basePrice) * (1 + variationRate)));
}

function buildOwnerDefinitions(phones) {
  return CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop, index) => ({
    email: OWNER_EMAIL(shop.seedIndex),
    name: OWNER_NAME(shop.seedIndex),
    phone: phones ? phones[index] : null,
    shop,
  }));
}

async function inspectSeedTargets(products, phones) {
  const ownerDefinitions = buildOwnerDefinitions(phones);
  const ownerEmails = ownerDefinitions.map((owner) => owner.email);
  const mapUrls = CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop) => shop.googleMapsUrl);
  const allShops = await Shop.find({}).select("owner shopName address googleMapsUrl").lean();
  const owners = await ShopOwner.find({ email: { $in: ownerEmails } })
    .select("email name phone isVerified isActive accountStatus")
    .lean();
  const ownersByEmail = new Map(owners.map((owner) => [owner.email, owner]));
  const ownerIds = owners.map((owner) => owner._id);
  const shopsByOwner = ownerIds.length
    ? await Shop.find({ owner: { $in: ownerIds } }).select("owner shopName address googleMapsUrl").lean()
    : [];
  const shopsByMapUrl = await Shop.find({ googleMapsUrl: { $in: mapUrls } })
    .select("owner shopName address googleMapsUrl")
    .lean();
  const identityKeys = products.map((product) =>
    computeProductIdentityKey({
      name: product.name,
      brand: product.brand || "",
      category: product.category || "",
      unit: product.unit || "",
      packSize: product.packSize || "",
    })
  );
  const canonicalProducts = await CanonicalProduct.find({ identityKey: { $in: identityKeys } })
    .select("identityKey isActive productId name brand category packSize image")
    .lean();
  const phoneOwners = phones
    ? await ShopOwner.find({ phone: { $in: phones } }).select("email phone").lean()
    : [];

  const conflicts = [];
  for (const ownerDefinition of ownerDefinitions) {
    const shopDefinition = ownerDefinition.shop;
    const owner = ownersByEmail.get(ownerDefinition.email);
    const ownedShop = owner
      ? shopsByOwner.find((shop) => String(shop.owner) === String(owner._id))
      : null;
    const mapShop = shopsByMapUrl.find((shop) => shop.googleMapsUrl === shopDefinition.googleMapsUrl);

    if (owner && owner.name !== ownerDefinition.name) {
      conflicts.push(`Owner email ${ownerDefinition.email} already belongs to a non-demo account.`);
    }
    if (owner?.isVerified === true) {
      conflicts.push(`Demo owner ${ownerDefinition.email} is marked as a verified real owner.`);
    }
    if (owner && owner.isActive !== true) {
      conflicts.push(`Demo owner ${ownerDefinition.email} is inactive; refusing to reactivate it.`);
    }
    if (owner && !["pending", "approved"].includes(owner.accountStatus)) {
      conflicts.push(`Demo owner ${ownerDefinition.email} has a non-demo account status.`);
    }
    if (owner && phones && owner.phone !== ownerDefinition.phone) {
      conflicts.push(`Existing demo owner ${ownerDefinition.email} has a different phone value; refusing to overwrite it.`);
    }
    if (owner && shopsByOwner.filter((shop) => String(shop.owner) === String(owner._id)).length > 1) {
      conflicts.push(`Demo owner ${ownerDefinition.email} is associated with more than one shop.`);
    }
    if (ownedShop && (
      ownedShop.googleMapsUrl !== shopDefinition.googleMapsUrl ||
      normalizeIdentity(ownedShop.address) !== normalizeIdentity(shopDefinition.address) ||
      ownedShop.shopName !== shopDefinition.shopName
    )) {
      conflicts.push(`Existing shop for ${ownerDefinition.email} does not match the demo record.`);
    }
    if (mapShop && (!owner || String(mapShop.owner) !== String(owner._id))) {
      conflicts.push(`Google Maps URL for ${shopDefinition.sourceShopName} is already assigned to another shop.`);
    }
  }

  const targetOwnerByPhone = new Map(
    ownerDefinitions.filter((owner) => owner.phone).map((owner) => [owner.phone, owner])
  );
  for (const phoneOwner of phoneOwners) {
    const targetOwner = targetOwnerByPhone.get(phoneOwner.phone);
    if (targetOwner && phoneOwner.email !== targetOwner.email) {
      conflicts.push(`A supplied test phone value already belongs to another account.`);
    }
  }

  for (const existingShop of allShops) {
    const ownerIsTarget = ownerIds.some((ownerId) => String(ownerId) === String(existingShop.owner));
    if (ownerIsTarget) continue;

    const matchingDefinition = CENTRAL_HYDERABAD_DEMO_SHOPS.find((shop) =>
      normalizeIdentity(existingShop.shopName) === normalizeIdentity(shop.shopName) ||
      normalizeIdentity(existingShop.shopName) === normalizeIdentity(shop.sourceShopName) ||
      normalizeIdentity(existingShop.address) === normalizeIdentity(shop.address)
    );
    if (matchingDefinition) {
      conflicts.push(`A non-demo shop already matches ${matchingDefinition.sourceShopName} by name or address.`);
    }
  }

  const inactiveCanonical = canonicalProducts.filter((product) => product.isActive === false);
  if (inactiveCanonical.length > 0) {
    conflicts.push(`${inactiveCanonical.length} selected canonical product(s) are inactive.`);
  }

  return {
    ownerDefinitions,
    owners,
    shopsByOwner,
    shopsByMapUrl,
    canonicalProducts,
    conflicts,
  };
}

function printPlan({ owners, shopsByOwner, canonicalProducts }, products, apply) {
  const existingDemoShops = shopsByOwner.length;
  const existingCanonicalCount = canonicalProducts.length;
  const productListings = products.length * CENTRAL_HYDERABAD_DEMO_SHOPS.length;

  console.log("NearBuy central Hyderabad demo seed");
  console.log(`Mode: ${apply ? "APPLY" : "DRY RUN (no database writes)"}`);
  console.log(`Shops: ${CENTRAL_HYDERABAD_DEMO_SHOPS.length} planned (${existingDemoShops} already present)`);
  console.log(`Owners: ${CENTRAL_HYDERABAD_DEMO_SHOPS.length} planned (${owners.length} already present)`);
  console.log(`Canonical products: ${products.length} selected (${existingCanonicalCount} already present)`);
  console.log(`ShopProduct listings: up to ${productListings}; existing product pairs will be preserved`);
  console.log("Shop coordinates: manual demo map pins; locationVerified=false.");
  console.log("Shop contact remains null; Maps URLs and addresses are stored exactly as supplied.");
}

async function seedCentralHyderabadDemoData() {
  if (process.argv.includes("--reset")) {
    throw new Error("This seed has no reset mode and will not delete records.");
  }

  const apply = process.argv.includes("--apply");
  const targetUri = getTargetUri();
  const products = getSeedProducts();
  const credentials = apply ? getApplyCredentials() : null;

  await connectToDb(targetUri);
  try {
    const targetState = await inspectSeedTargets(products, credentials?.phones);
    if (targetState.conflicts.length > 0) {
      throw new Error(`Preflight conflicts:\n- ${targetState.conflicts.join("\n- ")}`);
    }

    printPlan(targetState, products, apply);
    if (!apply) return { dryRun: true };

    const ownersByEmail = new Map(targetState.owners.map((owner) => [owner.email, owner]));
    const shopsByOwnerId = new Map(
      targetState.shopsByOwner.map((shop) => [String(shop.owner), shop])
    );
    const canonicalByIdentityKey = new Map(
      targetState.canonicalProducts.map((product) => [product.identityKey, product])
    );

    const canonicalDocumentMap = new Map();
    for (const product of products) {
      const identityKey = computeProductIdentityKey({
        name: product.name,
        brand: product.brand || "",
        category: product.category || "",
        unit: product.unit || "",
        packSize: product.packSize || "",
      });
      let canonical = canonicalByIdentityKey.get(identityKey);
      if (!canonical) {
        try {
          canonical = await CanonicalProduct.create({
            name: product.name,
            normalizedName: identityPart(product.name),
            identityKey,
            category: product.category,
            brand: product.brand || "",
            unit: product.unit,
            packSize: product.packSize || "",
            description: product.description || "",
            image: resolveProductImage(product),
            tier: product.tier || "popular",
            basePrice: product.basePrice || 0,
          });
        } catch (error) {
          if (error.code !== 11000) throw error;
          canonical = await CanonicalProduct.findOne({ identityKey });
          if (!canonical) throw error;
        }
        canonicalByIdentityKey.set(identityKey, canonical);
      }
      canonicalDocumentMap.set(product.name, canonical);
    }

    let createdOwners = 0;
    let updatedOwners = 0;
    let createdShops = 0;
    let updatedShops = 0;
    let createdProducts = 0;
    let skippedProducts = 0;

    for (let shopIndex = 0; shopIndex < CENTRAL_HYDERABAD_DEMO_SHOPS.length; shopIndex += 1) {
      const shopDefinition = CENTRAL_HYDERABAD_DEMO_SHOPS[shopIndex];
      const ownerEmail = OWNER_EMAIL(shopDefinition.seedIndex);
      const ownerName = OWNER_NAME(shopDefinition.seedIndex);
      let owner = ownersByEmail.get(ownerEmail);

      if (!owner) {
        owner = await ShopOwner.create({
          name: ownerName,
          email: ownerEmail,
          phone: credentials.phones[shopIndex],
          password: credentials.password,
          isVerified: false,
          isActive: true,
          accountStatus: "approved",
        });
        ownersByEmail.set(ownerEmail, owner);
        createdOwners += 1;
      } else if (owner.accountStatus === "pending") {
        const ownerUpdate = await ShopOwner.updateOne(
          { _id: owner._id, name: ownerName, isActive: true, isVerified: false, accountStatus: "pending" },
          { $set: { accountStatus: "approved" } },
        );
        if (ownerUpdate.matchedCount !== 1) {
          throw new Error(`Could not approve the synthetic demo owner ${ownerEmail}.`);
        }
        owner.accountStatus = "approved";
        updatedOwners += 1;
      }

      let shop = shopsByOwnerId.get(String(owner._id));
      if (!shop) {
        shop = await Shop.create({
          owner: owner._id,
          shopName: shopDefinition.shopName,
          address: shopDefinition.address,
          pincode: extractIndianPincode(shopDefinition.address),
          location: shopDefinition.location,
          locationSource: shopDefinition.locationSource,
          locationVerified: shopDefinition.locationVerified,
          locationType: shopDefinition.locationType,
          isApproximate: shopDefinition.isApproximate,
          contact: null,
          googleMapsUrl: shopDefinition.googleMapsUrl,
          status: "active",
        });
        shopsByOwnerId.set(String(owner._id), shop);
        createdShops += 1;
      } else {
        const updateResult = await Shop.updateOne(
          { _id: shop._id, owner: owner._id },
          {
            $set: {
              location: shopDefinition.location,
              locationSource: shopDefinition.locationSource,
              locationVerified: shopDefinition.locationVerified,
              locationType: shopDefinition.locationType,
              isApproximate: shopDefinition.isApproximate,
              pincode: extractIndianPincode(shopDefinition.address),
            },
          },
          { runValidators: true },
        );
        if (updateResult.matchedCount !== 1) {
          throw new Error(`Could not update coordinates for demo shop ${shopDefinition.code}.`);
        }
        if (updateResult.modifiedCount > 0) updatedShops += 1;
      }

      for (const product of products) {
        const canonical = canonicalDocumentMap.get(product.name);
        const existing = await ShopProduct.findOne({
          shop: shop._id,
          $or: [
            { canonicalProduct: canonical._id },
            { name: product.name, unit: product.unit, packSize: product.packSize || "" },
          ],
        }).select("_id");

        if (existing) {
          skippedProducts += 1;
          continue;
        }

        const quantity = Math.max(
          1,
          Math.round((product.defaultQuantity || 10) * (0.8 + (shopDefinition.seedIndex % 5) * 0.1))
        );
        await ShopProduct.create({
          shop: shop._id,
          canonicalProduct: canonical._id,
          name: canonical.name,
          description: canonical.description || "",
          category: canonical.category,
          brand: canonical.brand || "",
          image: resolveProductImage(canonical),
          price: calculateShopPrice(canonical.basePrice, shopDefinition.seedIndex),
          unit: canonical.unit,
          packSize: canonical.packSize || "",
          quantity,
          lowStockThreshold: product.lowStockThreshold || 5,
          isAvailable: quantity > 0,
        });
        createdProducts += 1;
      }
    }

    console.log(`Created owners: ${createdOwners}`);
    console.log(`Approved synthetic demo owners: ${updatedOwners}`);
    console.log(`Created shops: ${createdShops}`);
    console.log(`Updated demo shop locations: ${updatedShops}`);
    console.log(`Created shop products: ${createdProducts}`);
    console.log(`Preserved existing shop products: ${skippedProducts}`);
    return { createdOwners, createdShops, updatedShops, createdProducts, skippedProducts };
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedCentralHyderabadDemoData()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Central Hyderabad demo seed failed:", error.message);
      process.exit(1);
    });
}

module.exports = {
  calculateShopPrice,
  getSeedProducts,
  seedCentralHyderabadDemoData,
};
