const assert = require('assert');
const {
  validateCoordinates,
  calculateDistanceAndDuration,
  calculateRoute,
  getCaptainToShopRoute,
  getCaptainToCustomerRoute,
  getShopToCustomerRoute,
  calculateHaversineDistanceKm,
} = require('../services/googleMapsService');

async function runDeliveryMapsTests() {
  console.log('=== STARTING DELIVERY MAPS & ROUTING INTEGRATION TESTS ===\n');

  // Test 1: Coordinate Validation
  console.log('--- TEST 1: Coordinate Validation ---');
  const valid = validateCoordinates({ latitude: 17.3824, longitude: 78.4418 });
  assert.strictEqual(valid.latitude, 17.3824);
  assert.strictEqual(valid.longitude, 78.4418);

  assert.throws(() => validateCoordinates(null), /required/);
  assert.throws(() => validateCoordinates({ latitude: 95, longitude: 78.4418 }), /between -90 and 90/);
  assert.throws(() => validateCoordinates({ latitude: 17.3824, longitude: 195 }), /between -180 and 180/);
  console.log('✓ Valid coordinate bounds and types correctly verified');

  // Test 2: Local distance calculation & Prevention of fabricated 617 km
  console.log('\n--- TEST 2: Hyperlocal Distance Sanity vs Fabricated Distance ---');
  // Choti Masjid, Murad Nagar (17.3824, 78.4418) to Zeba Bagh (17.3868, 78.4408)
  const localDist = calculateHaversineDistanceKm(17.3824, 78.4418, 17.3868, 78.4408);
  console.log(`Local Murad Nagar to Zeba Bagh distance: ${localDist.toFixed(2)} km`);
  assert(localDist < 1.0, 'Micro-neighborhood distance should be under 1 km');

  // Cross-city Mumbai to Hyderabad (the bug that caused 617.3 km)
  const mumbaiDist = calculateHaversineDistanceKm(19.076, 72.8777, 17.3824, 78.4418);
  console.log(`Mumbai mock fallback distance: ${mumbaiDist.toFixed(1)} km`);
  assert(mumbaiDist > 600, 'Identified and confirmed old Mumbai mock coordinate bug caused 617+ km');
  console.log('✓ Verified local kirana deliveries are within genuine neighborhood bounds (~0.1-5 km)');

  // Test 3: Real Road Route Calculation with OSRM Fallback
  console.log('\n--- TEST 3: Road Routing & Polyline Coordinates ---');
  const origin = { latitude: 17.3824, longitude: 78.4418 };
  const destination = { latitude: 17.3868, longitude: 78.4408 };

  if (!process.env.GEOAPIFY_API_KEY) {
    await assert.rejects(
      () => calculateRoute(origin, destination),
      (error) => error.code === 'GEOAPIFY_CONFIG_ERROR'
    );
    console.log('! Geoapify key not configured; route API test correctly reports configuration error');
  } else {
    const routeResult = await calculateRoute(origin, destination);
    console.log('Route calculation returned:', {
      distance: routeResult.distance,
      duration: routeResult.duration,
      source: routeResult.route?.source,
      coordinatePointsCount: routeResult.route?.coordinates?.length,
    });
    assert(routeResult.distance && routeResult.distance.meters > 0, 'Road distance must be greater than 0');
    assert(routeResult.duration && routeResult.duration.seconds > 0, 'Road duration must be greater than 0');
    assert(Array.isArray(routeResult.route?.coordinates) && routeResult.route.coordinates.length >= 2);
    console.log('✓ Real road coordinates array returned and properly formatted for MapLibre [lat, lng]');
  }

  // Test 4: Captain to Shop Route
  console.log('\n--- TEST 4: Captain-to-Shop Route Calculation ---');
  if (process.env.GEOAPIFY_API_KEY) {
    const captainToShop = await getCaptainToShopRoute(origin, destination);
    assert(captainToShop.route && captainToShop.route.coordinates.length > 0);
    console.log(`✓ Captain to Shop route distance: ${captainToShop.distance.kilometers} km, ETA: ${captainToShop.duration.minutes} mins`);
  } else {
    await assert.rejects(() => getCaptainToShopRoute(origin, destination), (error) => error.code === 'GEOAPIFY_CONFIG_ERROR');
  }

  // Test 5: Shop to Customer Route
  console.log('\n--- TEST 5: Shop-to-Customer Route Calculation ---');
  const customerLoc = { latitude: 17.3885, longitude: 78.4510 }; // Asif Nagar
  if (process.env.GEOAPIFY_API_KEY) {
    const shopToCustomer = await getShopToCustomerRoute(destination, customerLoc);
    assert(shopToCustomer.route && shopToCustomer.route.coordinates.length > 0);
    console.log(`✓ Shop to Customer route distance: ${shopToCustomer.distance.kilometers} km, ETA: ${shopToCustomer.duration.minutes} mins`);
  } else {
    await assert.rejects(() => getShopToCustomerRoute(destination, customerLoc), (error) => error.code === 'GEOAPIFY_CONFIG_ERROR');
  }

  // Test 6: Geoapify configuration and key safety
  console.log('\n--- TEST 6: Geoapify Configuration ---');
  assert(!process.env.GOOGLE_MAP_API, 'Legacy Google Maps API key must not be configured');
  assert(!process.env.GOOGLE_MAPS_API_KEY, 'Legacy Google Maps API key alias must not be configured');
  console.log('✓ Legacy Google Maps key variables are absent');

  console.log('\n======================================================');
  console.log('ALL DELIVERY MAPS & ROUTING INTEGRATION TESTS PASSED!');
  console.log('======================================================');
}

runDeliveryMapsTests().catch((err) => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
