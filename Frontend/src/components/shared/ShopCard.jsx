import { memo } from 'react'
import { Link } from 'react-router-dom'
import { Store, MapPin } from 'lucide-react'
import { ROUTES } from '../../config/routes'
import { assetUrl } from '../../utils/format'
import { useLocation } from '../../context/LocationContext'
import { formatShopDistance, getShopDistanceFromLocation } from '../../utils/geo'

const ShopCard = memo(function ShopCard({ shop, className = '' }) {
  const { location } = useLocation()
  const distanceKm = getShopDistanceFromLocation(location, shop)
  const distanceText = formatShopDistance(distanceKm, { ...shop, isApproximate: true })

  return (
    <Link to={ROUTES.shop(shop.id)} state={{ shop }} className={`block overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] shadow-card transition-all duration-200 hover:border-[#F97316]/70 hover:shadow-lg hover:shadow-brand-500/10 active:scale-[0.99] ${className}`}>
      <div className="grid h-24 place-items-center bg-gradient-to-br from-[#FFF7ED] to-[#FFFFFF] text-[#F97316]">
        {shop.image ? <img src={assetUrl(shop.image)} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" /> : <Store className="h-9 w-9" aria-hidden />}
      </div>
      <div className="flex h-full flex-col p-3">
        <h3 className="truncate text-[15px] font-bold text-ink">{shop.name}</h3>
        {shop.address && <p className="mt-0.5 line-clamp-1 text-xs text-[#6B7280]">{shop.address}</p>}
        {distanceText ? (
          <p className="mt-1 inline-flex w-fit max-w-full items-center gap-1 text-xs font-semibold leading-snug text-[#F97316]">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden />
            <span>{distanceText}</span>
          </p>
        ) : (
          <p className="mt-1 inline-flex w-fit max-w-full items-center gap-1 text-[11px] font-medium leading-snug text-[#6B7280]">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden />
            <span>Distance unavailable</span>
          </p>
        )}
      </div>
    </Link>
  )
})

export default ShopCard
