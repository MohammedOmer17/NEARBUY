const assert = require("node:assert/strict");
const { rankNearbyShops } = require("../Controllers/shopController");
const { validateLocationPayload } = require("../Controllers/CustomerController");
const {
  DEFAULT_SHOP_DISCOVERY_RADIUS_KM,
  getShopDiscoveryRadiusKm,
} = require("../config/shopDiscovery");
const { extractIndianPincode, getShopPincode } = require("../utils/pincode");

const CUSTOMER = {
  latitude: 17.392,
  longitude: 78.477,
  pincode: "500001",
};

function makeShop(id, pincode, longitudeOffsetKm, options = {}) {
  const longitudeOffset = longitudeOffsetKm / (111.32 * Math.cos((CUSTOMER.latitude * Math.PI) / 180));
  return {
    _id: id,
    shopName: id,
    address: `Troop Bazaar, Hyderabad ${pincode}`,
    pincode,
    status: options.status || "active",
    owner: options.owner || { accountStatus: "approved", isActive: true },
    location: options.missingCoordinates
      ? { latitude: null, longitude: null }
      : { latitude: CUSTOMER.latitude, longitude: CUSTOMER.longitude + longitudeOffset },
    locationVerified: options.locationVerified === true,
  };
}

function discover(shops, location = CUSTOMER, radiusKm = 3) {
  return rankNearbyShops(shops, {
    ...location,
    radiusKm,
  });
}

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (error) {
    console.error(`✗ ${name}`);
    throw error;
  }
}

test("the configured default discovery radius is 3 km", () => {
  const previousRadius = process.env.SHOP_DISCOVERY_RADIUS_KM;
  try {
    delete process.env.SHOP_DISCOVERY_RADIUS_KM;
    assert.equal(DEFAULT_SHOP_DISCOVERY_RADIUS_KM, 3);
    assert.equal(getShopDiscoveryRadiusKm(), 3);
    process.env.SHOP_DISCOVERY_RADIUS_KM = "4.5";
    assert.equal(getShopDiscoveryRadiusKm(), 4.5);
    process.env.SHOP_DISCOVERY_RADIUS_KM = "invalid";
    assert.throws(() => getShopDiscoveryRadiusKm(), /must be a positive number/);
  } finally {
    if (previousRadius === undefined) delete process.env.SHOP_DISCOVERY_RADIUS_KM;
    else process.env.SHOP_DISCOVERY_RADIUS_KM = previousRadius;
  }
});

test("shops in the selected PIN code sort before closer nearby-PIN shops", () => {
  const shops = [
    makeShop("nearby-pin", "500002", 0.2),
    makeShop("same-pin", "500001", 0.7),
  ];
  assert.deepEqual(discover(shops).map((shop) => shop._id), ["same-pin", "nearby-pin"]);
  assert.equal(discover(shops)[0].samePincode, true);
});

test("nearby PIN-code shops are included only within the configured radius", () => {
  const shops = [
    makeShop("inside", "500002", 2.9),
    makeShop("outside", "500002", 5),
  ];
  assert.deepEqual(discover(shops).map((shop) => shop._id), ["inside"]);
});

test("a same-PIN shop outside the radius is excluded", () => {
  assert.deepEqual(discover([makeShop("outside-same-pin", "500001", 5)]), []);
});

test("shops with unverified usable coordinates are returned as approximate", () => {
  const [shop] = discover([makeShop("manual", "500001", 1)]);
  assert.equal(shop.isApproximate, true);
  assert.equal(shop.locationVerified, false);
  assert.equal(shop.distanceKm, 1);
});

test("shops without coordinates are excluded from distance-based results", () => {
  assert.deepEqual(discover([makeShop("no-coordinates", "500001", 0, {
    missingCoordinates: true,
  })]), []);
});

test("PIN-only discovery supports GPS-denied customers and returns only same-PIN shops", () => {
  const shops = [
    makeShop("same-pin-no-coordinates", "500001", 0, { missingCoordinates: true }),
    makeShop("nearby-pin", "500002", 0.2),
  ];
  const results = discover(shops, { pincode: "500001" });
  assert.deepEqual(results.map((shop) => shop._id), ["same-pin-no-coordinates"]);
  assert.equal(results[0].samePincode, true);
  assert.equal(results[0].distanceKm, null);
});

test("customer location validation accepts PIN-only selection and rejects partial coordinates", () => {
  assert.deepEqual(validateLocationPayload(null, null, "500001"), {
    valid: true,
    location: { latitude: null, longitude: null, pincode: "500001" },
  });
  assert.equal(validateLocationPayload(17.39, null, "500001").valid, false);
  assert.equal(validateLocationPayload(null, null, "000001").valid, false);
});

test("only active shops with active, approved owners are discoverable", () => {
  const shops = [
    makeShop("approved", "500001", 0.2),
    makeShop("pending-owner", "500001", 0.3, {
      owner: { accountStatus: "pending", isActive: true },
    }),
    makeShop("inactive-owner", "500001", 0.4, {
      owner: { accountStatus: "approved", isActive: false },
    }),
    makeShop("inactive-shop", "500001", 0.5, { status: "inactive" }),
  ];
  assert.deepEqual(discover(shops).map((shop) => shop._id), ["approved"]);
});

test("Murad Nagar same-PIN shops retain priority over nearby areas", () => {
  const shops = [
    makeShop("nearby", "500001", 0.1),
    makeShop("murad-nagar", "500028", 0.8),
  ];
  const results = discover(shops, {
    latitude: CUSTOMER.latitude,
    longitude: CUSTOMER.longitude,
    pincode: "500028",
  });
  assert.deepEqual(results.map((shop) => shop._id), ["murad-nagar", "nearby"]);
});

test("distant shops do not leak into results merely because they share a city", () => {
  const shops = [
    makeShop("nearby-area", "500002", 2),
    makeShop("distant-area", "500072", 30),
  ];
  assert.deepEqual(discover(shops).map((shop) => shop._id), ["nearby-area"]);
});

test("PIN-code extraction refuses ambiguous address matches", () => {
  assert.equal(extractIndianPincode("Troop Bazaar, Hyderabad 500001"), "500001");
  assert.equal(extractIndianPincode("500001 to 500002"), null);
  assert.equal(getShopPincode({ pincode: null, address: "Troop Bazaar 500001" }), "500001");
});

console.log("Shop discovery checks passed.");
