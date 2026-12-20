import { memo } from 'react'
import { Link } from 'react-router-dom'
import { Store, MapPin } from 'lucide-react'
import { ROUTES } from '../../config/routes'
import { assetUrl } from '../../utils/format'
import { getShopAreaLabel, formatShopDistance } from '../../utils/geo'

const ShopCard = memo(function ShopCard({ shop, className = '' }) {
  const distanceText = formatShopDistance(shop.distanceKm, shop)
  const areaText = getShopAreaLabel(shop)

  return (
    <Link to={ROUTES.shop(shop.id)} state={{ shop }} className={`block overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] shadow-card transition-all duration-200 hover:border-[#F97316]/70 hover:shadow-lg hover:shadow-brand-500/10 active:scale-[0.99] ${className}`}>
      <div className="grid h-24 place-items-center bg-gradient-to-br from-[#FFF7ED] to-[#FFFFFF] text-[#F97316]">
        {shop.image ? <img src={assetUrl(shop.image)} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" /> : <Store className="h-9 w-9" aria-hidden />}
      </div>
      <div className="p-3">
        <h3 className="truncate text-[15px] font-bold text-ink">{shop.name}</h3>
        {shop.address && <p className="mt-0.5 line-clamp-1 text-xs text-[#6B7280]">{shop.address}</p>}
        {areaText && <p className="mt-1 text-[11px] font-semibold text-[#6B7280]">{areaText}</p>}
        {distanceText ? (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] border border-[#E5E7EB] px-2.5 py-0.5 text-xs font-semibold text-[#FB923C]">
            <MapPin className="h-3 w-3" aria-hidden />{distanceText}
          </p>
        ) : (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FFFFFF] border border-[#E5E7EB]/60 px-2.5 py-0.5 text-[11px] font-medium text-[#6B7280]">
            <MapPin className="h-3 w-3" aria-hidden />Distance unavailable
          </p>
        )}
      </div>
    </Link>
  )
})

export default ShopCard
