import assert from 'node:assert/strict'
import test from 'node:test'
import {
  countAvailableShops,
  findExactCatalogueMatch,
  groupProductsByIdentity,
  isUsableCatalogueImage,
  normalizeCatalogueName,
  normalizeProduct,
  normalizeShop,
} from './normalizers.js'

test('exact catalogue name matching is case- and whitespace-insensitive, but not partial', () => {
  const product = { _id: 'catalog-1', name: 'Toor Dal', image: '/images/toor-dal.jpg' }
  const brandedProduct = {
    _id: 'catalog-2',
    name: 'Amul Pasteurized Butter (100g)',
    brand: 'Amul',
    image: 'https://images.example/amul-butter.jpg',
  }

  assert.equal(normalizeCatalogueName('  TOOR   DAL  '), 'toor dal')
  assert.equal(findExactCatalogueMatch([product], '  TOOR   DAL  ').product, product)
  assert.equal(findExactCatalogueMatch([product], 'toor').status, 'none')
  assert.equal(findExactCatalogueMatch([brandedProduct], 'amul pasteurized butter (100g)').image, brandedProduct.image)
})

test('exact catalogue matching refuses ambiguous entries and placeholder images', () => {
  const first = { _id: 'catalog-1', name: 'Rice', image: '/images/product-placeholder.svg' }
  const second = { _id: 'catalog-2', name: ' RICE ', image: '/images/rice.jpg' }

  assert.equal(findExactCatalogueMatch([first, second], 'Rice').status, 'ambiguous')
  assert.equal(findExactCatalogueMatch([first], 'rice').image, '')
  assert.equal(isUsableCatalogueImage('/images/product-placeholder.svg'), false)
  assert.equal(isUsableCatalogueImage('https://images.example/rice.jpg'), true)
})

test('groups same branded product offers while preserving shop IDs and prices', () => {
  const base = { name: 'Bath Soap', brand: 'Fresh Day', category: 'Personal Care', unit: 'piece' }
  const groups = groupProductsByIdentity([
    { ...base, id: 'meera-soap', shopId: 'meera', shopName: 'Meera', price: 38 },
    { ...base, id: 'asha-soap', shopId: 'asha', shopName: 'Asha', price: 35 },
    { ...base, id: 'ravi-soap', shopId: 'ravi', shopName: 'Ravi', price: 40 },
  ])

  assert.equal(groups.length, 1)
  assert.deepEqual(groups[0].offers.map(({ id, shopId, price }) => [id, shopId, price]), [
    ['asha-soap', 'asha', 35],
    ['meera-soap', 'meera', 38],
    ['ravi-soap', 'ravi', 40],
  ])
  assert.equal(groups[0].availableShopCount, 3)
})

test('available shop counts exclude unavailable offers and deduplicate shop IDs', () => {
  const offers = [
    { id: 'one-a', shopId: 'shop-1', available: true },
    { id: 'one-b', shop: { _id: 'shop-1' }, available: true },
    { id: 'two', shopId: 'shop-2', isAvailable: true },
    { id: 'three', shopId: 'shop-3', available: false },
  ]

  assert.equal(countAvailableShops(offers), 2)
  assert.equal(groupProductsByIdentity([
    { name: 'Milk', brand: 'Farm', category: 'Dairy', unit: 'L', shopId: 'shop-1', available: false },
    { name: 'Milk', brand: 'Farm', category: 'Dairy', unit: 'L', shopId: 'shop-2', available: true },
  ])[0].availableShopCount, 1)
})

test('keeps different brands and pack sizes separate', () => {
  const base = { name: 'Bath Soap', brand: 'Fresh Day', category: 'Personal Care', unit: 'piece', packSize: '1 piece' }
  const groups = groupProductsByIdentity([
    { ...base, id: 'regular' },
    { ...base, id: 'other-size', packSize: '3 pieces' },
    { ...base, id: 'other-brand', brand: 'Clean Day' },
  ])

  assert.equal(groups.length, 3)
  assert.ok(groups.every((group) => group.offers.length === 1))
})

test('does not merge records when identity is too weak and normalizes shop offer details', () => {
  const groups = groupProductsByIdentity([
    { id: 'unbranded-a', name: 'Bath Soap', unit: 'piece' },
    { id: 'unbranded-b', name: 'Bath Soap', unit: 'piece' },
  ])
  const offer = normalizeProduct({
    _id: 'shop-product',
    name: 'Bath Soap',
    brand: 'Fresh Day',
    unit: 'piece',
    price: 35,
    isAvailable: true,
    shop: { _id: 'shop-1', shopName: "Asha's Fresh Mart" },
  })

  assert.equal(groups.length, 2)
  assert.equal(offer.id, 'shop-product')
  assert.equal(offer.shopId, 'shop-1')
  assert.equal(offer.shopName, "Asha's Fresh Mart")
  assert.equal(offer.price, 35)
})

test('normalizeProduct accurately normalizes prices, units, and availability for shop catalogues', () => {
  const populated = normalizeProduct({
    _id: 'sp-101',
    name: 'India Gate Feast Rozzana Basmati Rice (1kg)',
    price: 115,
    unit: 'kg',
    packSize: '1 kg',
    quantity: 45,
    isAvailable: true,
    shop: { _id: 'shop-azhar', shopName: 'AZHAR KIRANA AND GENERAL STORE (Demo)' },
  })

  assert.equal(populated.id, 'sp-101')
  assert.equal(populated.shopId, 'shop-azhar')
  assert.equal(populated.shopName, 'AZHAR KIRANA AND GENERAL STORE (Demo)')
  assert.equal(populated.price, 115)
  assert.equal(populated.unit, 'kg')
  assert.equal(populated.packSize, '1 kg')
  assert.equal(populated.available, true)

  const unpopulated = normalizeProduct({
    _id: 'sp-102',
    name: 'Fortune Everyday Basmati Rice (1kg)',
    price: '95',
    unit: 'kg',
    shop: 'shop-azhar',
    quantity: 0,
    isAvailable: true,
  })

  assert.equal(unpopulated.id, 'sp-102')
  assert.equal(unpopulated.shopId, 'shop-azhar')
  assert.equal(unpopulated.price, 95)
  assert.equal(unpopulated.available, false, 'quantity 0 should mark item unavailable')

  const missingPrice = normalizeProduct({
    _id: 'sp-103',
    name: 'Unknown Item',
    price: null,
    unit: 'piece',
    shopId: 'shop-azhar',
  })

  assert.equal(missingPrice.price, 0)
  assert.equal(missingPrice.shopId, 'shop-azhar')
})

test('normalizeShop preserves PIN priority and marks unverified location distance approximate', () => {
  const shop = normalizeShop({
    _id: 'shop-demo-location',
    shopName: 'Demo Kirana',
    pincode: '500001',
    samePincode: true,
    distanceKm: 1.24,
    locationVerified: false,
  })

  assert.equal(shop.pincode, '500001')
  assert.equal(shop.samePincode, true)
  assert.equal(shop.distanceKm, 1.24)
  assert.equal(shop.isApproximate, true)
})
