import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, ChevronDown, MapPin, ShoppingBag, SearchX, Store } from 'lucide-react'
import { useLocation } from '../../../context/LocationContext'
import { useCart } from '../../../context/CartContext'
import { useNotifications } from '../../../context/NotificationContext'
import { orderApi, productApi, shopApi } from '../../../services/api'
import { groupProductsByIdentity } from '../../../services/normalizers'
import {
  getShopDiscoveryCacheKey,
  isValidCoordinate,
  isValidIndianPincode,
} from '../../../utils/geo'
import { ROUTES } from '../../../config/routes'
import { formatDateTime } from '../../../utils/format'
import SearchBar from '../../../components/shared/SearchBar'
import CategoryChips from '../../../components/shared/CategoryChips'
import ShopCard from '../../../components/shared/ShopCard'
import ProductCard from '../../../components/shared/ProductCard'
import BrandLogo from '../../../components/shared/BrandLogo'
import Skeleton from '../../../components/ui/Skeleton'
import { ProductGridSkeleton, ShopCardSkeleton } from '../../../components/ui/SkeletonLayouts'
import EmptyState from '../../../components/ui/EmptyState'
import Button from '../../../components/ui/Button'

const matches = (q, ...fields) => fields.some((f) => f?.toLowerCase().includes(q))

const writeStorage = (key, val) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(val))
  } catch {
    // ignore
  }
}

// In-memory cache to make tab switching (Home <-> Orders <-> Profile) instantaneous
let homeDataCache = {
  key: null,
  timestamp: 0,
  shopsList: [],
  allProducts: [],
  nearbyAvailable: false,
  discoveryRadiusKm: null,
  discoveryError: '',
}

export default function HomePage() {
  const { location, openSheet } = useLocation()
  const { itemCount, openCart } = useCart()
  const { unread } = useNotifications()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  
  const cacheKey = getShopDiscoveryCacheKey(location)
  const isCacheFresh =
    homeDataCache.key === cacheKey && Date.now() - homeDataCache.timestamp < 120000
  const [homeData, setHomeData] = useState(homeDataCache)
  const [loading, setLoading] = useState(!isCacheFresh)
  const hasDataForLocation = homeData.key === cacheKey
  const shopsList = hasDataForLocation ? homeData.shopsList : []
  const allProducts = hasDataForLocation ? homeData.allProducts : []
  const nearbyAvailable = hasDataForLocation && homeData.nearbyAvailable === true
  const discoveryError = hasDataForLocation ? homeData.discoveryError : ''

  // Load only shops eligible for the selected PIN code and coordinates.
  useEffect(() => {
    let alive = true
    async function loadData() {
      if (!hasDataForLocation) {
        setLoading(true)
        writeStorage('nb_cached_shop_ids', [])
        writeStorage('nb_cached_shops', [])
        writeStorage('nb_cached_products', [])
      }
      try {
        let fetchedShops = []
        let nearbyAvailable = false
        let discoveryRadiusKm = null
        let discoveryError = ''
        const hasDiscoveryLocation =
          isValidIndianPincode(location?.pincode) ||
          isValidCoordinate(location?.latitude, location?.longitude)

        if (hasDiscoveryLocation) {
          try {
            const discovery = await shopApi.nearby(
              location?.latitude,
              location?.longitude,
              location?.pincode,
            )
            fetchedShops = discovery.shops
            nearbyAvailable = discovery.nearbyAvailable
            discoveryRadiusKm = discovery.discoveryRadiusKm
          } catch (err) {
            console.error('Failed to fetch location-matched shops:', err)
            discoveryError = 'Unable to load shops for this location right now. Please try again later.'
          }
        }

        // Cache known shop IDs for seamless cross-page navigation
        const ids = fetchedShops.map((s) => s.id).filter(Boolean)
        writeStorage('nb_cached_shop_ids', ids)
        writeStorage('nb_cached_shops', fetchedShops)

        // Load every discovered shop so product cards count all nearby stock.
        let prods = []
        try {
          const productPromises = fetchedShops.map(async (shop) => {
            try {
              return await productApi.byShop(shop.id)
            } catch (shopErr) {
              console.warn(`Failed to fetch products for shop ${shop.id}:`, shopErr)
              return []
            }
          })
          const results = await Promise.all(productPromises)
          prods = results.flat()
        } catch (err) {
          console.error('Failed to load products for home comparison:', err)
        }

        if (alive) {
          homeDataCache = {
            key: cacheKey,
            timestamp: Date.now(),
            shopsList: fetchedShops,
            allProducts: prods,
            nearbyAvailable,
            discoveryRadiusKm,
            discoveryError,
          }
          setHomeData(homeDataCache)
          writeStorage('nb_cached_shops', fetchedShops)
          writeStorage('nb_cached_products', prods)
        }
      } catch (err) {
        console.error('Home load error:', err)
      } finally {
        if (alive) setLoading(false)
      }
    }

    // If cache is fresh, skip re-fetching
    if (!isCacheFresh) {
      loadData()
    }
    return () => {
      alive = false
    }
  }, [location?.latitude, location?.longitude, location?.pincode, isCacheFresh, cacheKey])

  // Group cross-shop products by canonical/normalized identity
  const canonicalProducts = useMemo(() => {
    return groupProductsByIdentity(allProducts)
  }, [allProducts])

  // Extract distinct category tabs
  const categories = useMemo(() => {
    const s = new Set()
    for (const p of canonicalProducts) {
      if (p.category) s.add(p.category)
    }
    return ['All', ...Array.from(s)]
  }, [canonicalProducts])

  // Filter canonical products based on active category & query
  const visibleProducts = useMemo(() => {
    let list = canonicalProducts
    if (category) {
      list = list.filter((p) => p.category?.toLowerCase() === category.toLowerCase())
    }
    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter((p) => matches(q, p.name, p.category, p.brand))
    }
    return list
  }, [canonicalProducts, category, query])

  // Filter nearby shops if search query is provided
  const visibleShops = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return shopsList
    return shopsList.filter((s) => matches(q, s.name, s.address))
  }, [shopsList, query])

  const noResults = Boolean(query) && !visibleProducts.length && !visibleShops.length

  return (
    <div className="min-h-full bg-[#FFF7ED] text-ink">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-[#FFF7ED]/95 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={openSheet}
            aria-label="Change delivery location"
            className="flex-1 text-left transition active:opacity-75"
          >
            <span className="flex items-center gap-1 text-[11px] font-bold tracking-wide text-[#F97316]">
              <MapPin className="h-3.5 w-3.5 text-[#F97316]" /> Deliver to
            </span>
            <span className="flex items-center gap-1 text-sm sm:text-base font-extrabold tracking-tight truncate max-w-[240px] text-ink">
              {location ? (location.label || location.address || 'Saved location') : 'Set your location'}
              <ChevronDown className="h-4 w-4 shrink-0 text-[#6B7280]" />
            </span>
            {location?.updatedAt && (
              <span className="block text-[10px] text-[#6B7280]">
                Updated {formatDateTime(location.updatedAt)}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCart}
              aria-label={`Cart, ${itemCount} items`}
              className="relative grid h-10 w-10 place-items-center rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-ink hover:border-[#F97316] transition active:scale-95"
            >
              <ShoppingBag className="h-5 w-5" />
              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gradient-to-r from-[#F97316] to-[#EA580C] px-1 text-[11px] font-bold text-ink shadow">
                  {itemCount}
                </span>
              )}
            </button>
            <Link
              to={ROUTES.notifications}
              aria-label={`Notifications, ${unread} unread`}
              className="relative grid h-10 w-10 place-items-center rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-ink hover:border-[#F97316] transition active:scale-95"
            >
              <Bell className="h-5 w-5" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gradient-to-r from-[#F97316] to-[#EA580C] px-1 text-[11px] font-bold text-ink shadow">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
          </div>
        </div>

        <SearchBar
          className="mt-3.5"
          value={query}
          onChange={setQuery}
          placeholder="Search for products or shops..."
        />
      </header>

      <div className="space-y-6 px-4 pb-8 pt-4">
        <div className="relative overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50 via-white to-brand-50 p-5 shadow-card">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700">NearBuy</p>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink">Everyday essentials, closer.</h2>
              <p className="mt-1 text-sm text-subtext">Compare products from shops serving your selected location.</p>
            </div>
            <BrandLogo className="h-14 w-14 shrink-0 object-contain" />
          </div>
        </div>

        {/* Location setup prompt if not yet set */}
        {!location && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#E5E7EB]">
              <MapPin className="h-5 w-5" />
            </div>
            <p className="flex-1 text-xs font-semibold text-ink">
              Set your current location to discover shops that serve your area.
            </p>
            <Button size="sm" onClick={openSheet} className="text-xs">
              Set Location
            </Button>
          </div>
        )}

        {noResults ? (
          <EmptyState
            icon={SearchX}
            title="No matches found"
            text={`Nothing matched "${query}". Try searching a different keyword.`}
            action={
              <Button variant="soft" onClick={() => setQuery('')}>
                Clear search
              </Button>
            }
          />
        ) : (
          <>
            {/* Nearby Shops Section */}
            <section id="popular-products">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">Nearby Shops</h2>
                {visibleShops.length > 0 && (
                  <span className="text-xs font-semibold text-subtext">{visibleShops.length} found</span>
                )}
              </div>

              {loading ? (
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-hidden px-4" aria-busy="true" aria-label="Loading nearby shops">
                  <ShopCardSkeleton className="w-56 sm:w-60 lg:w-64" />
                  <ShopCardSkeleton className="w-56 sm:w-60 lg:w-64" />
                </div>
              ) : visibleShops.length ? (
                <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4">
                  {visibleShops.map((s) => (
                    <ShopCard key={s.id} shop={s} className="w-56 shrink-0 snap-start sm:w-60 lg:w-64" />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FFFFFF] p-5 text-center">
                  <Store className="mx-auto h-8 w-8 text-[#6B7280]" />
                  <p className="mt-2 text-xs font-semibold text-ink">
                    {discoveryError
                      ? discoveryError
                      : !location
                      ? 'Choose a location to find shops'
                      : nearbyAvailable
                        ? `No approved shops within ${homeData.discoveryRadiusKm || 3} km`
                        : isValidIndianPincode(location.pincode)
                          ? `No approved shops found in PIN code ${location.pincode}`
                          : 'Nearby shop discovery is unavailable for this location'}
                  </p>
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    {discoveryError
                      ? 'Please check your connection and try again.'
                      : !location
                      ? 'Use your current location to see shops that serve your area.'
                      : 'Try another location or check back when approved shops are available nearby.'}
                  </p>
                </div>
              )}
            </section>

            {location && !nearbyAvailable && isValidIndianPincode(location.pincode) && (
              <p className="text-[11px] text-[#6B7280]" role="status">
                Nearby distance matching is unavailable. Showing shops in PIN code {location.pincode} only.
              </p>
            )}

            {/* Popular Products Near You Section */}
            <section id="popular-products">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">Popular Products Near You</h2>
                {visibleProducts.length > 0 && (
                  <a href="#popular-products" className="text-xs font-bold text-brand-700 hover:underline">See All &gt;</a>
                )}
              </div>

              {categories.length > 1 && (
                <CategoryChips categories={categories} value={category} onChange={setCategory} />
              )}

              <div className="mt-3.5">
                {loading ? (
                  <ProductGridSkeleton count={6} />
                ) : visibleProducts.length ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {visibleProducts.map((p) => (
                      <ProductCard key={p.key || p.id} product={p} showCompare={true} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No products available"
                    text="Products will appear here once local shops add items to their catalogue."
                  />
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
