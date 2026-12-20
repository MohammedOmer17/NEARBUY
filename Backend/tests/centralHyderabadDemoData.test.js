const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Shop = require("../models/ShopModel");
const { sanitizeCustomerProduct } = require("../Controllers/shopProductController");
const { rankNearbyShops } = require("../Controllers/shopController");
const { extractIndianPincode } = require("../utils/pincode");
const {
  CENTRAL_HYDERABAD_DEMO_SHOPS,
  DEMO_PRODUCT_NAMES,
} = require("../scripts/data/centralHyderabadDemoShops");
const {
  calculateShopPrice,
  getSeedProducts,
} = require("../scripts/seedCentralHyderabadDemoData");

async function run() {
  assert.equal(CENTRAL_HYDERABAD_DEMO_SHOPS.length, 8);
  assert.equal(new Set(CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop) => shop.code)).size, 8);
  assert.equal(new Set(CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop) => shop.googleMapsUrl)).size, 8);
  assert.deepEqual(
    CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop) => shop.seedIndex),
    [4, 5, 6, 10, 11, 12, 13, 14],
  );
  assert.deepEqual(
    [...new Set(CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop) => shop.locality))].sort(),
    ["King Koti", "Ramkoti", "Sultan Bazaar", "Troop Bazaar"],
  );
  assert.ok(CENTRAL_HYDERABAD_DEMO_SHOPS.every((shop) =>
    extractIndianPincode(shop.address) === "500001" &&
    shop.contact === null &&
    Number.isFinite(shop.location.latitude) &&
    Number.isFinite(shop.location.longitude) &&
    shop.location.latitude >= -90 &&
    shop.location.latitude <= 90 &&
    shop.location.longitude >= -180 &&
    shop.location.longitude <= 180 &&
    shop.locationSource === "manual_demo" &&
    shop.locationVerified === false &&
    shop.locationType === "Google Maps business listing pin" &&
    shop.isApproximate === false &&
    shop.googleMapsUrl.startsWith("https://www.google.com/maps/")
  ));

  assert.equal(DEMO_PRODUCT_NAMES.length, 28);
  assert.equal(new Set(DEMO_PRODUCT_NAMES).size, 28);
  assert.equal(getSeedProducts().length, 28);

  const demoShop = new Shop({
    owner: new mongoose.Types.ObjectId(),
    shopName: CENTRAL_HYDERABAD_DEMO_SHOPS[0].shopName,
    address: CENTRAL_HYDERABAD_DEMO_SHOPS[0].address,
    contact: null,
    location: CENTRAL_HYDERABAD_DEMO_SHOPS[0].location,
    locationSource: CENTRAL_HYDERABAD_DEMO_SHOPS[0].locationSource,
    locationVerified: CENTRAL_HYDERABAD_DEMO_SHOPS[0].locationVerified,
    locationType: CENTRAL_HYDERABAD_DEMO_SHOPS[0].locationType,
    isApproximate: CENTRAL_HYDERABAD_DEMO_SHOPS[0].isApproximate,
    googleMapsUrl: CENTRAL_HYDERABAD_DEMO_SHOPS[0].googleMapsUrl,
  });
  await demoShop.validate();

  const nearbyShops = rankNearbyShops(
    [
      {
        _id: "near",
        shopName: "Nearby demo",
        address: "Troop Bazaar, Hyderabad 500001",
        status: "active",
        owner: { accountStatus: "approved", isActive: true },
        location: { latitude: 17.393, longitude: 78.477 },
      },
    ],
    { latitude: 17.392, longitude: 78.477, pincode: "500001", radiusKm: 3 },
  );
  assert.deepEqual(nearbyShops.map((shop) => shop._id), ["near"]);

  const customerProduct = sanitizeCustomerProduct({
    _id: "product-id",
    quantity: 24,
    lowStockThreshold: 5,
    isAvailable: true,
    price: 99,
  });
  assert.equal("quantity" in customerProduct, false);
  assert.equal("lowStockThreshold" in customerProduct, false);
  assert.equal(customerProduct.isAvailable, true);
  assert.equal(customerProduct.price, 99);

  const demoPrices = new Set(
    CENTRAL_HYDERABAD_DEMO_SHOPS.map((shop) => calculateShopPrice(145, shop.seedIndex)),
  );
  assert.ok(demoPrices.size > 1);
  assert.ok([...demoPrices].every((price) => price > 0));

  console.log("Central Hyderabad demo seed and customer inventory privacy checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
