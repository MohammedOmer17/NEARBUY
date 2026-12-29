import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bike,
  MapPin,
  Package,
  TrendingUp,
  Power,
  Navigation,
  ArrowRight,
  Clock,
  Phone,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Store,
  Bell,
} from 'lucide-react'
import { useCaptainAuth } from '../../context/CaptainAuthContext'
import { useNotifications } from '../../context/NotificationContext'
import { captainApi } from '../../services/api'
import { ROUTES } from '../../config/routes'
import { formatCurrency } from '../../utils/format'
import { createSocket } from '../../services/socket'
import Button from '../../components/ui/Button'
import Skeleton from '../../components/ui/Skeleton'
import { CaptainMissionSkeleton } from '../../components/ui/SkeletonLayouts'

export default function CaptainHomePage() {
  const navigate = useNavigate()
  const { captain, updateAvailability, updateLocation } = useCaptainAuth()
  const { unread } = useNotifications()

  const [currentDelivery, setCurrentDelivery] = useState(null)
  const [availableOffers, setAvailableOffers] = useState([])
  const [serviceAreas, setServiceAreas] = useState([])
  const [historyCount, setHistoryCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [offersLoading, setOffersLoading] = useState(false)
  const [acceptingId, setAcceptingId] = useState(null)
  const [offerError, setOfferError] = useState('')
  const [locUpdating, setLocUpdating] = useState(false)
  const [locSuccess, setLocSuccess] = useState('')
  const [toggleLoading, setToggleLoading] = useState(false)

  const isOnline = captain?.availabilityStatus === 'available' || captain?.availabilityStatus === 'busy'

  const loadData = async () => {
    try {
      const [curRes, histRes, offersRes, areasRes] = await Promise.all([
        captainApi.currentDelivery().catch(() => null),
        captainApi.deliveryHistory().catch(() => []),
        captainApi.availableDeliveries().catch(() => []),
        captainApi.serviceAreas().catch(() => null),
      ])
      setCurrentDelivery(curRes)
      setHistoryCount(Array.isArray(histRes) ? histRes.length : 0)
      setAvailableOffers(Array.isArray(offersRes) ? offersRes : [])
      if (Array.isArray(areasRes?.serviceAreas)) {
        setServiceAreas(areasRes.serviceAreas)
      } else if (Array.isArray(captain?.serviceAreas)) {
        setServiceAreas(captain.serviceAreas)
      }
    } finally {
      setLoading(false)
      setOffersLoading(false)
    }
  }

  useEffect(() => {
    loadData()

    const socket = createSocket('captain')

    socket.on('new_delivery_available', () => {
      captainApi.availableDeliveries().then((offers) => {
        if (Array.isArray(offers)) setAvailableOffers(offers)
      }).catch(() => {})
    })

    socket.on('delivery_claimed', ({ orderId }) => {
      setAvailableOffers((prev) =>
        prev.filter((o) => String(o.id || o.orderId) !== String(orderId))
      )
    })

    socket.on('order_status_updated', () => {
      loadData()
    })

    return () => {
      socket.disconnect()
    }
  }, [captain?.serviceAreas ? captain.serviceAreas.map(a => a.localityId || a.id || a.name).join(',') : ''])

  const handleAcceptOffer = async (orderId) => {
    setAcceptingId(orderId)
    setOfferError('')
    try {
      await captainApi.acceptDelivery(orderId)
      await loadData()
      navigate(ROUTES.captainDelivery(orderId))
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Unable to accept this delivery'
      setOfferError(msg)
      captainApi.availableDeliveries().then((offers) => {
        if (Array.isArray(offers)) setAvailableOffers(offers)
      }).catch(() => {})
    } finally {
      setAcceptingId(null)
    }
  }

  const handleToggleOnline = async () => {
    setToggleLoading(true)
    try {
      const nextStatus = isOnline ? 'offline' : 'available'
      await updateAvailability(nextStatus)
    } catch (err) {
      console.error('Failed to toggle status:', err)
    } finally {
      setToggleLoading(false)
    }
  }

  const [locError, setLocError] = useState('')

  const handlePingLocation = () => {
    setLocUpdating(true)
    setLocSuccess('')
    setLocError('')
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            await updateLocation(position.coords.latitude, position.coords.longitude)
            setLocSuccess('GPS location updated!')
            setTimeout(() => setLocSuccess(''), 4000)
          } catch (err) {
            console.error('Location update failed:', err)
            setLocError('Failed to save GPS location.')
          } finally {
            setLocUpdating(false)
          }
        },
        (err) => {
          setLocUpdating(false)
          if (err.code === 1) {
            setLocError('GPS permission denied. Please allow location access.')
          } else {
            setLocError('GPS signal unavailable. Please check device location.')
          }
          setTimeout(() => setLocError(''), 5000)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
      )
    } else {
      setLocUpdating(false)
      setLocError('Geolocation is not supported by your browser.')
    }
  }

  return (
    <div className="space-y-4 p-4 pb-20 text-ink">
      {/* Top Header Card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-gradient-to-br from-[#FFF7ED] via-[#FFEDD5] to-[#FFF7ED] p-5 text-ink shadow-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] text-lg font-black text-[#F97316]">
              <Bike className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6B7280]">Welcome Back,</p>
              <h1 className="text-lg font-black tracking-tight text-ink">{captain?.name || 'Partner Captain'}</h1>
            </div>
          </div>

          {/* Header Actions: Notifications + Online/Offline Toggle */}
          <div className="flex items-center gap-2">
            <Link
              to={ROUTES.captainNotifications}
              className="relative grid h-8 w-8 place-items-center rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-ink hover:border-[#F97316] transition"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-gradient-to-r from-[#F97316] to-[#EA580C] px-1 text-[9px] font-black text-ink shadow-xs">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={handleToggleOnline}
              disabled={toggleLoading}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow-md transition-all ${
                isOnline
                  ? 'bg-[#16A34A] text-ink ring-4 ring-[#16A34A]/30'
                  : 'bg-[#FFF7ED] border border-[#E5E7EB] text-[#6B7280] hover:text-ink'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
            </button>
          </div>
        </div>

        {/* Status announcement */}
        <div className="mt-4 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] p-3 text-xs text-[#6B7280]">
          {isOnline ? (
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 animate-ping rounded-full bg-[#16A34A]" />
              <span className="text-ink">You are Online. Delivery missions will appear automatically when assigned.</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#6B7280]" />
              <span>You are currently Offline. Tap button above to start accepting missions.</span>
            </div>
          )}
        </div>
      </div>

      {/* GPS Location Tracker Card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4 text-[#F97316]" />
            <h2 className="text-xs font-bold text-ink">Captain GPS Location</h2>
          </div>
          <button
            type="button"
            onClick={handlePingLocation}
            disabled={locUpdating}
            className="flex items-center gap-1 text-[11px] font-bold text-[#F97316] hover:text-[#FB923C]"
          >
            <RefreshCw className={`h-3 w-3 ${locUpdating ? 'animate-spin' : ''}`} />
            {locUpdating ? 'Pinging…' : 'Update GPS'}
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] p-3 text-xs">
          <div className="flex items-center gap-2 text-[#6B7280]">
            <MapPin className="h-4 w-4 shrink-0 text-[#F97316]" />
            <div>
              <p className="font-semibold text-ink">
                {captain?.location?.latitude
                  ? `${captain.location.latitude.toFixed(4)}, ${captain.location.longitude.toFixed(4)}`
                  : 'Location not pinged yet'}
              </p>
              <p className="text-[10px] text-[#6B7280]">
                Used for customer live route calculation and dispatch
              </p>
            </div>
          </div>
          {locSuccess && (
            <span className="rounded-lg bg-[#16A34A]/20 border border-[#16A34A]/40 px-2 py-1 text-[10px] font-bold text-[#16A34A]">
              {locSuccess}
            </span>
          )}
          {locError && (
            <span className="rounded-lg bg-danger/20 border border-danger/40 px-2 py-1 text-[10px] font-bold text-danger">
              {locError}
            </span>
          )}
        </div>
      </div>

      {/* Service Coverage Localities Card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#F97316]" />
            <h2 className="text-xs font-bold text-ink">Active Service Coverage</h2>
          </div>
          <Link
            to={ROUTES.captainProfile}
            className="text-[11px] font-bold text-[#F97316] hover:text-[#FB923C]"
          >
            {serviceAreas.length > 0 ? 'Edit Localities' : 'Select Areas'}
          </Link>
        </div>

        {loading ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5" aria-busy="true" aria-label="Loading service areas">
            <Skeleton className="h-6 w-24 rounded-xl" />
            <Skeleton className="h-6 w-32 rounded-xl" />
            <Skeleton className="h-6 w-20 rounded-xl" />
          </div>
        ) : serviceAreas.length === 0 ? (
          <div className="mt-2.5 rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FFFFFF] p-3 text-xs text-[#6B7280] flex items-center justify-between">
            <span className="text-[11px]">No delivery areas configured. Set localities to get offers.</span>
            <Link
              to={ROUTES.captainProfile}
              className="rounded-xl bg-[#FFF7ED] border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-bold text-[#FB923C] shrink-0 ml-2"
            >
              Configure
            </Link>
          </div>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {serviceAreas.map((sa) => (
              <span
                key={sa.localityId || sa.id}
                className="inline-flex items-center gap-1 rounded-xl bg-[#FFF7ED] border border-[#E5E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#FB923C]"
              >
                <MapPin className="h-2.5 w-2.5 text-[#F97316] shrink-0" />
                {sa.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Available Delivery Offers Section */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#F97316]" />
            <h2 className="text-sm font-bold text-ink">Incoming Delivery Offers</h2>
          </div>
          <span className="rounded-full bg-[#FFF7ED] border border-[#E5E7EB] px-2.5 py-0.5 text-[10px] font-bold text-[#FB923C]">
            {availableOffers.length} {availableOffers.length === 1 ? 'Available' : 'Available'}
          </span>
        </div>

        {offerError && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl bg-danger/15 border border-danger/30 p-3 text-xs text-danger">
            <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
            <span>{offerError}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading delivery offers">
            <CaptainMissionSkeleton />
            <CaptainMissionSkeleton />
          </div>
        ) : availableOffers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FFFFFF] p-4 text-center text-xs text-[#6B7280]">
            {isOnline
              ? 'No open delivery offers in your areas right now. New missions will appear here automatically.'
              : 'Switch duty status to ONLINE to receive incoming delivery dispatch offers.'}
          </div>
        ) : (
          <div className="space-y-3">
            {availableOffers.map((offer) => {
              const offerId = offer.orderId || offer.id
              const isClaiming = acceptingId === offerId
              return (
                <div
                  key={offerId}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-sm hover:border-[#F97316]/50 transition"
                >
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
                    <span className="font-mono text-xs font-black text-[#F97316]">
                      ORDER #{String(offerId).slice(-6).toUpperCase()}
                    </span>
                    <span className="text-xs font-black text-ink">
                      {formatCurrency(offer.totalAmount || 0)}
                    </span>
                  </div>

                  {/* Route & Locality Summary */}
                  <div className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="grid h-4 w-4 place-items-center rounded-full bg-[#FFF7ED] border border-[#E5E7EB] text-[9px] font-bold text-[#FB923C] shrink-0">
                        P
                      </div>
                      <p className="truncate text-ink font-semibold">
                        {offer.shopName}
                        {offer.pickupLocality ? ` (${offer.pickupLocality})` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="grid h-4 w-4 place-items-center rounded-full bg-[#FFF7ED] border border-[#E5E7EB] text-[9px] font-bold text-[#F97316] shrink-0">
                        D
                      </div>
                      <p className="truncate text-ink font-semibold">
                        Drop: {offer.deliveryLocality || 'Customer Destination'}
                        {offer.distanceText ? ` • ${offer.distanceText}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#6B7280] border-t border-[#E5E7EB] pt-2">
                    <span>{offer.itemsCount || 1} items</span>
                    <span className="font-semibold text-[#FB923C] capitalize">
                      {offer.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Paid Online'}
                    </span>
                  </div>

                  <Button
                    full
                    disabled={isClaiming || !isOnline}
                    onClick={() => handleAcceptOffer(offerId)}
                    className="mt-3 text-xs font-bold py-2.5"
                  >
                    {isClaiming ? 'Claiming Mission…' : 'Accept Delivery Mission'}
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Active Delivery Mission Card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#F97316]" />
            <h2 className="text-sm font-bold text-ink">Active Delivery Mission</h2>
          </div>
          {currentDelivery && (
            <span className="rounded-full bg-[#FFF7ED] border border-[#E5E7EB] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FB923C]">
              {currentDelivery.orderStatus.replace(/_/g, ' ')}
            </span>
          )}
        </div>

        {loading ? (
          <CaptainMissionSkeleton />
        ) : currentDelivery ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2.5">
                <span className="text-xs font-bold text-[#F97316]">
                  Order #{String(currentDelivery.orderId || currentDelivery.id).slice(-6).toUpperCase()}
                </span>
                <span className="text-xs font-extrabold text-ink">
                  {formatCurrency(currentDelivery.totalAmount)}
                </span>
              </div>

              {/* Pickup & Drop Points */}
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <div className="mt-0.5 grid h-4 w-4 place-items-center rounded-full bg-[#FFF7ED] border border-[#E5E7EB] text-[9px] font-bold text-[#FB923C]">
                    P
                  </div>
                  <div>
                    <p className="font-bold text-ink">{currentDelivery.shopName}</p>
                    <p className="text-[11px] text-[#6B7280]">{currentDelivery.shopAddress}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <div className="mt-0.5 grid h-4 w-4 place-items-center rounded-full bg-[#FFF7ED] border border-[#E5E7EB] text-[9px] font-bold text-[#F97316]">
                    D
                  </div>
                  <div>
                    <p className="font-bold text-ink">{currentDelivery.customerName}</p>
                    <p className="text-[11px] text-[#6B7280]">{currentDelivery.deliveryAddress}</p>
                  </div>
                </div>
              </div>

              {/* Items Summary */}
              <div className="mt-3 flex items-center justify-between text-[11px] text-[#6B7280] border-t border-[#E5E7EB] pt-2">
                <span>{currentDelivery.items?.length || 1} items to deliver</span>
                <span className="font-semibold text-[#FB923C] capitalize">
                  Payment: {currentDelivery.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Paid Online'}
                </span>
              </div>
            </div>

            <Button
              full
              className="py-3 text-xs"
              onClick={() => navigate(ROUTES.captainDelivery(currentDelivery.orderId || currentDelivery.id))}
            >
              Open Delivery Mission
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280] mb-2">
              <Bike className="h-6 w-6" />
            </div>
            <p className="text-xs font-bold text-ink">No Active Delivery</p>
            <p className="mt-1 max-w-xs text-[11px] text-[#6B7280]">
              {isOnline
                ? 'Stay online. When a customer order is ready for pickup, your mission details will appear here.'
                : 'Turn your status to ONLINE to start receiving delivery assignments.'}
            </p>
            <button
              type="button"
              onClick={loadData}
              className="mt-3 text-xs font-bold text-[#F97316] hover:text-[#FB923C] flex items-center gap-1"
            >
              <RefreshCw className="h-3 w-3" /> Refresh Status
            </button>
          </div>
        )}
      </div>

      {/* Quick Partner Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          to={ROUTES.captainHistory}
          className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card hover:border-[#F97316]/50 transition"
        >
          <div className="flex items-center justify-between text-[#6B7280]">
            <span className="text-xs font-medium">Completed</span>
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{historyCount}</p>
          <p className="text-[10px] text-[#6B7280] mt-1">Deliveries logged</p>
        </Link>

        <Link
          to={ROUTES.captainEarnings}
          className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card hover:border-[#F97316]/50 transition"
        >
          <div className="flex items-center justify-between text-[#6B7280]">
            <span className="text-xs font-medium">Earnings</span>
            <TrendingUp className="h-4 w-4 text-[#F97316]" />
          </div>
          <p className="mt-2 text-2xl font-black text-ink">
            {formatCurrency(historyCount * 45)}
          </p>
          <p className="text-[10px] text-[#FB923C] font-semibold mt-1">View Payouts →</p>
        </Link>
      </div>

      {/* Vehicle Overview card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Bike className="h-4 w-4 text-[#F97316]" />
            <div>
              <p className="font-bold text-ink">
                {captain?.vehicle?.model || 'Partner Vehicle'} ({captain?.vehicle?.type || 'Bike'})
              </p>
              <p className="text-[10px] text-[#6B7280] font-mono">{captain?.vehicle?.number || 'MH02AB1234'}</p>
            </div>
          </div>
          <Link
            to={ROUTES.captainProfile}
            className="text-[11px] font-bold text-[#F97316] hover:text-[#FB923C]"
          >
            Manage Profile
          </Link>
        </div>
      </div>
    </div>
  )
}
