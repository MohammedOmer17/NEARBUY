import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isValidCoordinate,
  haversineDistanceKm,
  getShopDistanceFromLocation,
  rankShopsByDistance,
  formatDistance,
  formatShopDistance,
  formatDuration,
  getShopAreaLabel,
  getShopDiscoveryCacheKey,
  getNearestLocality,
  getNearestLocalityLabel,
  HYDERABAD_LOCALITIES,
} from './geo.js'

test('isValidCoordinate validates coordinate ranges correctly', () => {
  assert.equal(isValidCoordinate(17.3824, 78.4418), true)
  assert.equal(isValidCoordinate(0, 0), true)
  assert.equal(isValidCoordinate(-90, 180), true)
  assert.equal(isValidCoordinate(91, 78.4418), false)
  assert.equal(isValidCoordinate(17.3824, 181), false)
  assert.equal(isValidCoordinate(null, 78.4418), false)
  assert.equal(isValidCoordinate(undefined, undefined), false)
  assert.equal(isValidCoordinate('abc', 'xyz'), false)
})

test('haversineDistanceKm computes accurate distance between Erragadda and Murad Nagar', () => {
  // Erragadda: 17.4544, 78.4357
  // Murad Nagar: 17.3824, 78.4418
  const distance = haversineDistanceKm(17.4544, 78.4357, 17.3824, 78.4418)
  assert.ok(distance !== null)
  // Distance should be approximately 8.0 to 8.6 km
  assert.ok(distance >= 7.8 && distance <= 8.8, `Expected ~8.1 km, got ${distance}`)
})

test('shop card distance uses the active customer coordinates instead of a stale API distance', () => {
  const shop = {
    distanceKm: 99,
    location: { latitude: 17.3824, longitude: 78.4418 },
  }
  const distance = getShopDistanceFromLocation(
    { latitude: 17.3824, longitude: 78.4418 },
    shop,
  )

  assert.equal(distance, 0)
  assert.equal(getShopDistanceFromLocation(
    { latitude: 17.4544, longitude: 78.4357 },
    shop,
  ), haversineDistanceKm(17.4544, 78.4357, 17.3824, 78.4418))
  assert.equal(getShopDistanceFromLocation(null, shop), 99)
  assert.equal(getShopDistanceFromLocation(
    { latitude: 17.3824, longitude: 78.4418 },
    { distanceKm: null, location: null },
  ), null)
})

test('rankShopsByDistance sorts nearest first and excludes unknown or out-of-radius shops', () => {
  const shops = [
    { id: 'far', location: { latitude: 17.45, longitude: 78.44 } },
    { id: 'unknown', location: null },
    { id: 'near', location: { latitude: 17.393, longitude: 78.473 } },
    { id: 'middle', location: { latitude: 17.3852, longitude: 78.478 } },
  ]

  const ranked = rankShopsByDistance(shops, 17.392, 78.477, 2)

  assert.deepEqual(ranked.map((shop) => shop.id), ['near', 'middle'])
  assert.ok(ranked[0].distanceKm < ranked[1].distanceKm)
})

test('location-keyed shop discovery refreshes for changed PIN codes and coordinates', () => {
  const troopBazaar = { latitude: 17.3852114, longitude: 78.4779789, pincode: '500001' }
  const changedPincode = { ...troopBazaar, pincode: '500028' }
  const changedCoordinates = { ...troopBazaar, latitude: 17.3824 }

  assert.notEqual(getShopDiscoveryCacheKey(troopBazaar), getShopDiscoveryCacheKey(changedPincode))
  assert.notEqual(getShopDiscoveryCacheKey(troopBazaar), getShopDiscoveryCacheKey(changedCoordinates))
  assert.equal(getShopDiscoveryCacheKey({ pincode: '500001' }), '::500001')
})

test('shop area labels reflect backend PIN-code priority', () => {
  assert.equal(getShopAreaLabel({ samePincode: true }), 'Same area')
  assert.equal(getShopAreaLabel({ samePincode: false }), 'Nearby area')
  assert.equal(getShopAreaLabel({}), null)
})

test('formatDistance formats km cleanly', () => {
  assert.equal(formatDistance(1.234), '1.23 km')
  assert.equal(formatDistance(0.55), '0.55 km')
  assert.equal(formatDistance(0.004), '<0.01 km')
  assert.equal(formatDistance(null, 'Unavailable'), 'Unavailable')
  assert.equal(formatDistance({ kilometers: 2.3, meters: 2300 }), '2.3 km')
  assert.equal(formatDistance({ meters: 1500 }), '1.5 km')
  assert.equal(formatDistance({ meters: 250 }), '0.25 km')
  assert.equal(formatDistance({ text: '3.4 km' }), '3.4 km')
  assert.equal(formatDistance('1.4 km'), '1.4 km')
})

test('formatShopDistance marks approximate coordinates without the straight-line suffix', () => {
  assert.equal(
    formatShopDistance(1.234, { locationSource: 'manual_demo', locationVerified: false }),
    'Approx. 1.23 km',
  )
  assert.equal(
    formatShopDistance(1.234, { locationVerified: true }),
    '1.23 km',
  )
  assert.equal(
    formatShopDistance(0.24, { locationVerified: false }),
    'Approx. 0.24 km',
  )
  assert.equal(formatShopDistance(null, {}, 'Distance unavailable'), 'Distance unavailable')
})

test('formatDuration formats minutes and seconds cleanly', () => {
  assert.equal(formatDuration(5), '5 mins')
  assert.equal(formatDuration({ minutes: 6.9, seconds: 414 }), '7 mins')
  assert.equal(formatDuration({ seconds: 120 }), '2 mins')
  assert.equal(formatDuration({ text: '10 mins' }), '10 mins')
  assert.equal(formatDuration(null, '5 mins'), '5 mins')
  assert.equal(formatDuration('5 mins'), '5 mins')
})

test('getNearestLocality resolves Erragadda accurately for Erragadda coordinates', () => {
  const locality = getNearestLocality(17.4544, 78.4357)
  assert.ok(locality)
  assert.equal(locality.id, 'erragadda')
  assert.equal(locality.pincode, '500018')
  assert.ok(locality.address.includes('Erragadda'))
})

test('getNearestLocality resolves Murad Nagar accurately for Murad Nagar coordinates', () => {
  const locality = getNearestLocality(17.3824, 78.4418)
  assert.ok(locality)
  assert.equal(locality.id, 'murad-nagar')
  assert.equal(locality.pincode, '500028')
})

test('getNearestLocality resolves the recently added Hyderabad localities', () => {
  assert.equal(getNearestLocality(17.393, 78.473).id, 'abids')
  assert.equal(getNearestLocality(17.3852114, 78.4779789).id, 'troop-bazaar')
  assert.equal(getNearestLocality(17.3919974, 78.4753794).id, 'jagdish-market')
})

test('getNearestLocalityLabel returns clean locality name', () => {
  const label = getNearestLocalityLabel(17.3824, 78.4418)
  assert.equal(label, 'Murad Nagar, Hyderabad')
})

test('HYDERABAD_LOCALITIES has valid data for all entries', () => {
  assert.ok(HYDERABAD_LOCALITIES.length >= 20)
  for (const loc of HYDERABAD_LOCALITIES) {
    assert.ok(loc.id, 'Locality should have id')
    assert.ok(loc.label, 'Locality should have label')
    assert.ok(loc.address, 'Locality should have address')
    assert.ok(isValidCoordinate(loc.latitude, loc.longitude), `Invalid coords for ${loc.label}`)
    assert.ok(loc.pincode && /^\d{6}$/.test(loc.pincode), `Invalid pincode for ${loc.label}`)
  }
})

test('Abids, Troop Bazaar, and Jagdish Market are searchable selectable localities', () => {
  const expectedLocalities = [
    ['abids', 'Abids, Hyderabad'],
    ['troop-bazaar', 'Troop Bazaar, Hyderabad'],
    ['jagdish-market', 'Jagdish Market, Hyderabad'],
  ]

  for (const [id, label] of expectedLocalities) {
    const locality = HYDERABAD_LOCALITIES.find((entry) => entry.id === id)
    assert.ok(locality, `${label} should be available in the location selector`)
    assert.equal(locality.label, label)
    assert.equal(locality.pincode, '500001')
    assert.ok(isValidCoordinate(locality.latitude, locality.longitude))
    assert.ok(locality.label.toLowerCase().includes(label.split(',')[0].toLowerCase()))
  }

  const muradNagar = HYDERABAD_LOCALITIES.find((entry) => entry.id === 'murad-nagar')
  assert.equal(muradNagar.latitude, 17.3824)
  assert.equal(muradNagar.longitude, 78.4418)
  assert.equal(muradNagar.pincode, '500028')
})
