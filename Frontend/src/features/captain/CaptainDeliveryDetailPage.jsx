import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Bike,
  Store,
  MapPin,
  Phone,
  CheckCircle2,
  Navigation,
  ArrowLeft,
  DollarSign,
  AlertCircle,
  Package,
  ShieldCheck,
  Check,
  RefreshCw,
} from 'lucide-react'
import { captainApi, mapsApi } from '../../services/api'
import { createSocket } from '../../services/socket'
import { ROUTES } from '../../config/routes'
import { formatCurrency } from '../../utils/format'
import { formatDistance, formatDuration } from '../../utils/geo'
import Button from '../../components/ui/Button'
import DeliveryMap from '../../components/shared/DeliveryMap'

export default function CaptainDeliveryDetailPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()

  const [delivery, setDelivery] = useState(null)
  const [routeInfo, setRouteInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [checkedItems, setCheckedItems] = useState({})
  const [hasArrivedAtShop, setHasArrivedAtShop] = useState(false)

  // Live GPS tracking state
  const [gpsActive, setGpsActive] = useState(false)
  const [gpsError, setGpsError] = useState(null)
  const [lastCoords, setLastCoords] = useState(null)
  const watchIdRef = useRef(null)
  const socketRef = useRef(null)

  // Load delivery mission
  const fetchDelivery = async () => {
    try {
      setError('')
      const cur = await captainApi.currentDelivery()
      if (cur && (String(cur.id) === String(orderId) || String(cur.orderId) === String(orderId))) {
        setDelivery(cur)
        if (cur.delivery?.arrivedAt) {
          setHasArrivedAtShop(true)
        }
      } else {
        // Fallback: check history
        const hist = await captainApi.deliveryHistory()
        const match = hist.find(
          (d) => String(d.id) === String(orderId) || String(d.orderId) === String(orderId)
        )
        if (match) {
          setDelivery(match)
        } else if (cur) {
          setDelivery(cur)
        } else {
          setError('Delivery mission not found or already completed.')
        }
      }
    } catch (err) {
      setError('Unable to load delivery mission details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDelivery()
  }, [orderId])

  // Try to load route directions
  const fetchRoute = (coords = lastCoords) => {
    if (!delivery) return
    const activeId = delivery.orderId || delivery.id
    const shopId = delivery.shopId || delivery.shop?._id || delivery.shop
    if (['picked_up', 'out_for_delivery'].includes(delivery.orderStatus)) {
      mapsApi
        .captainToCustomer(activeId, coords)
        .then((res) => setRouteInfo(res?.data || res))
        .catch(() => setRouteInfo(null))
    } else if (shopId) {
      mapsApi
        .captainToShop(shopId, coords)
        .then((res) => setRouteInfo(res?.data || res))
        .catch(() => setRouteInfo(null))
    }
  }

  useEffect(() => {
    fetchRoute()
  }, [delivery?.orderStatus, delivery?.orderId, delivery?.id])

  // Live GPS tracking across active mission (heading to shop, at store, picked up, on the road)
  useEffect(() => {
    const isMissionActive = delivery && ['ready', 'picked_up', 'out_for_delivery'].includes(delivery.orderStatus)
    if (!isMissionActive) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current)
        watchIdRef.current = null
      }
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
      setGpsActive(false)
      return
    }

    const activeOrderId = delivery.orderId || delivery.id
    const socket = createSocket('captain')
    socketRef.current = socket

    const handleLocation = (pos) => {
      const lat = pos.coords.latitude
      const lng = pos.coords.longitude
      const newCoords = { latitude: lat, longitude: lng, time: new Date() }
      setLastCoords(newCoords)
      setGpsActive(true)
      setGpsError(null)

      if (socket.connected) {
        socket.emit('captain_location_update', {
          orderId: activeOrderId,
          latitude: lat,
          longitude: lng,
        })
      }
      captainApi.updateLocation(lat, lng).catch((locationError) => {
        setGpsError(locationError?.response?.data?.message || 'Live location could not be saved to the server.')
      })
    }

    const handleError = (err) => {
      setGpsActive(false)
      if (err.code === 1) {
        setGpsError('GPS permission denied. Please allow location access to share live route.')
      } else {
        setGpsError('GPS signal unavailable. Tracking paused.')
      }
    }

    if ('geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        handleLocation,
        handleError,
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
      )
    } else {
      setGpsError('Geolocation is not supported on this device.')
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current)
        watchIdRef.current = null
      }
      socket.disconnect()
      socketRef.current = null
      setGpsActive(false)
    }
  }, [delivery?.orderStatus, delivery?.orderId, delivery?.id])

  const activeId = delivery?.orderId || delivery?.id || orderId

  // Action 1: Confirm arrival at shop
  const handleConfirmArrival = async () => {
    setActionLoading(true)
    setError('')
    try {
      await captainApi.confirmArrived(activeId)
      setHasArrivedAtShop(true)
      setSuccessMsg('Arrival at shop confirmed! Please verify the package items.')
      await fetchDelivery()
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to confirm arrival.')
    } finally {
      setActionLoading(false)
    }
  }

  // Action 2: Confirm pickup from shop
  const handleConfirmPickup = async () => {
    setActionLoading(true)
    setError('')
    try {
      await captainApi.confirmPickup(activeId)
      setSuccessMsg('Package picked up from store successfully!')
      await fetchDelivery()
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to confirm pickup.')
    } finally {
      setActionLoading(false)
    }
  }

  // Action 3: Start delivery to customer
  const handleStartDelivery = async () => {
    setActionLoading(true)
    setError('')
    try {
      await captainApi.startDelivery(activeId)
      setSuccessMsg('Out for delivery! Navigate safely to the customer.')
      await fetchDelivery()
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to start delivery.')
    } finally {
      setActionLoading(false)
    }
  }

  // Action 4: Collect COD cash payment
  const handleCollectPayment = async () => {
    setActionLoading(true)
    setError('')
    try {
      await captainApi.collectPayment(activeId)
      setSuccessMsg('Cash payment collected successfully!')
      await fetchDelivery()
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to collect payment.')
    } finally {
      setActionLoading(false)
    }
  }

  // Action 5: Complete delivery
  const handleCompleteDelivery = async () => {
    setActionLoading(true)
    setError('')
    try {
      await captainApi.completeDelivery(activeId)
      setSuccessMsg('Mission Complete! Delivery finished successfully.')
      setTimeout(() => {
        navigate(ROUTES.captainHome)
      }, 1500)
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to complete delivery.')
    } finally {
      setActionLoading(false)
    }
  }

  const toggleCheckItem = (idx) => {
    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-[#6B7280]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#F97316] border-t-transparent mb-2" />
        <p className="text-sm">Loading delivery mission…</p>
      </div>
    )
  }

  if (error && !delivery) {
    return (
      <div className="p-6 text-center">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-rose-950/60 text-rose-400 border border-rose-800 mx-auto mb-3">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold text-ink">{error}</h2>
        <p className="text-xs text-[#6B7280] mt-1">This delivery mission is not currently active.</p>
        <Button
          variant="primary"
          className="mt-4"
          onClick={() => navigate(ROUTES.captainHome)}
        >
          Return to Home
        </Button>
      </div>
    )
  }

  const status = delivery?.orderStatus || 'ready'
  const isCod = delivery?.paymentMethod === 'cod'
  const isPaid = delivery?.paymentStatus === 'paid'

  return (
    <div className="min-h-screen bg-[#FFF7ED] pb-28 text-ink">
      {/* Header bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E5E7EB] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur">
        <button
          type="button"
          onClick={() => navigate(ROUTES.captainHome)}
          className="flex items-center gap-1.5 text-xs font-bold text-ink hover:text-[#F97316] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Home</span>
        </button>
        <span className="font-mono text-xs font-black text-[#F97316]">
          MISSION #{String(activeId).slice(-6).toUpperCase()}
        </span>
        <span className="rounded-full bg-[#F97316]/15 border border-[#F97316]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FB923C]">
          {status.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="mx-auto max-w-4xl space-y-4 p-4">
        {/* Alerts */}
        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-danger/20 bg-danger-50 p-3 text-xs text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-ok/20 bg-ok-50 p-3 text-xs text-ok">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Completion celebration view matching Screen 9 */}
        {status === 'completed' ? (
          <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 text-center shadow-card">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-[#16A34A]/20 text-[#16A34A] ring-4 ring-[#16A34A]/30">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h2 className="text-xl font-black text-ink">Delivery Completed!</h2>
            <p className="mt-1 font-mono text-xs text-[#6B7280]">
              Order #{String(activeId).slice(-8).toUpperCase()}
            </p>

            <div className="mt-5 rounded-2xl border border-line bg-brand-50 p-4 text-left">
              <span className="text-xs font-semibold text-subtext">Payment method</span>
              <p className="mt-1 text-sm font-bold text-ink">
                {isCod ? 'Cash on delivery' : 'Paid online'}
              </p>
            </div>

            <Button
              variant="primary"
              full
              className="mt-6 bg-gradient-to-r from-[#F97316] to-[#EA580C] py-3.5 text-sm font-bold shadow-md"
              onClick={() => navigate(ROUTES.captainHome)}
            >
              Back to Home
            </Button>
          </div>
        ) : (
          <>
            {/* Real Interactive Delivery Map */}
            <DeliveryMap
              captain={
                lastCoords ||
                (delivery?.captain?.location
                  ? delivery.captain.location
                  : delivery?.captain?.latitude
                  ? { latitude: delivery.captain.latitude, longitude: delivery.captain.longitude }
                  : null)
              }
              shop={
                delivery?.shop?.location
                  ? {
                      name: delivery.shop.shopName || delivery.shopName,
                      address: delivery.shop.address || delivery.shopAddress,
                      latitude: delivery.shop.location.latitude,
                      longitude: delivery.shop.location.longitude,
                    }
                  : {
                      name: delivery?.shopName || 'Merchant Shop',
                      address: delivery?.shopAddress || '',
                      latitude: delivery?.shopLatitude,
                      longitude: delivery?.shopLongitude,
                    }
              }
              customer={
                delivery?.deliveryLocation
                  ? {
                      name: delivery.customerName || 'Customer',
                      address: delivery.deliveryAddress,
                      latitude: delivery.deliveryLocation.latitude,
                      longitude: delivery.deliveryLocation.longitude,
                    }
                  : {
                      name: delivery?.customerName || 'Customer',
                      address: delivery?.deliveryAddress || '',
                    }
              }
              route={routeInfo?.route || routeInfo}
              activeLeg={['picked_up', 'out_for_delivery', 'completed'].includes(status) ? 'shop_to_customer' : 'captain_to_shop'}
              orderStatus={status}
              distance={routeInfo?.distance}
              duration={routeInfo?.duration}
              isOutOfRange={routeInfo?.isOutOfRange}
              googleMapsUrl={routeInfo?.googleMapsUrl}
              gpsActive={gpsActive}
              gpsError={gpsError}
              title={
                status === 'ready' && !hasArrivedAtShop
                  ? 'Navigate to Merchant Store'
                  : status === 'ready' && hasArrivedAtShop
                  ? 'Arrived at Store • Ready for Pickup'
                  : status === 'picked_up'
                  ? 'Order Picked Up • Ready to Start Transit'
                  : 'Out for Delivery • Navigate to Customer Drop'
              }
            />

            {/* Milestone Steps Bar */}
            <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280]">
                <div
                  className={`flex flex-col items-center gap-1 ${
                    hasArrivedAtShop || status !== 'ready' ? 'text-[#F97316] font-bold' : ''
                  }`}
                >
                  <div
                    className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${
                      hasArrivedAtShop || status !== 'ready'
                        ? 'bg-gradient-to-r from-[#F97316] to-[#EA580C] text-ink font-bold'
                        : 'bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280]'
                    }`}
                  >
                    1
                  </div>
                  <span>Arrive</span>
                </div>
                <div className={`h-0.5 flex-1 mx-1 -mt-4 ${hasArrivedAtShop || status !== 'ready' ? 'bg-[#F97316]' : 'bg-[#E5E7EB]'}`} />
                <div
                  className={`flex flex-col items-center gap-1 ${
                    status === 'picked_up' || status === 'out_for_delivery' || status === 'completed'
                      ? 'text-[#F97316] font-bold'
                      : ''
                  }`}
                >
                  <div
                    className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${
                      status === 'picked_up' || status === 'out_for_delivery' || status === 'completed'
                        ? 'bg-gradient-to-r from-[#F97316] to-[#EA580C] text-ink font-bold'
                        : 'bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280]'
                    }`}
                  >
                    2
                  </div>
                  <span>Pickup</span>
                </div>
                <div className={`h-0.5 flex-1 mx-1 -mt-4 ${status === 'picked_up' || status === 'out_for_delivery' || status === 'completed' ? 'bg-[#F97316]' : 'bg-[#E5E7EB]'}`} />
                <div
                  className={`flex flex-col items-center gap-1 ${
                    status === 'out_for_delivery' || status === 'completed'
                      ? 'text-[#F97316] font-bold'
                      : ''
                  }`}
                >
                  <div
                    className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${
                      status === 'out_for_delivery' || status === 'completed'
                        ? 'bg-gradient-to-r from-[#F97316] to-[#EA580C] text-ink font-bold'
                        : 'bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280]'
                    }`}
                  >
                    3
                  </div>
                  <span>On Way</span>
                </div>
                <div className={`h-0.5 flex-1 mx-1 -mt-4 ${status === 'completed' ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'}`} />
                <div
                  className={`flex flex-col items-center gap-1 ${
                    status === 'completed' ? 'text-[#16A34A] font-bold' : ''
                  }`}
                >
                  <div
                    className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${
                      status === 'completed'
                        ? 'bg-[#16A34A] text-ink font-bold'
                        : 'bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280]'
                    }`}
                  >
                    4
                  </div>
                  <span>Delivered</span>
                </div>
              </div>
            </div>

            {/* Merchant Store Pickup Card */}
            <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-[#EA580C]" />
                  <h3 className="text-xs font-bold text-ink">Merchant Pickup</h3>
                </div>
                <span className="rounded-full bg-brand-50/60 border border-[#EA580C]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#EA580C]">
                  Store
                </span>
              </div>

              <div className="space-y-1 text-xs">
                <p className="font-bold text-ink text-sm">{delivery?.shopName || 'Shop'}</p>
                <p className="text-[#6B7280] text-[11px]">{delivery?.shopAddress || 'Address on file'}</p>
              </div>

              {delivery?.shopContact && (
                <a
                  href={`tel:${delivery.shopContact}`}
                  className="mt-3 flex items-center justify-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-2.5 text-xs font-bold text-[#F97316] hover:bg-[#FFF7ED] transition"
                >
                  <Phone className="h-3.5 w-3.5 text-[#F97316]" />
                  <span>Call Shop ({delivery.shopContact})</span>
                </a>
              )}
            </div>

            {/* Customer Drop-off Card */}
            <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#F97316]" />
                  <h3 className="text-xs font-bold text-ink">Customer Delivery</h3>
                </div>
                <span className="rounded-full bg-brand-50/60 border border-[#F97316]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#F97316]">
                  Destination
                </span>
              </div>

              <div className="space-y-1 text-xs">
                <p className="font-bold text-ink text-sm">{delivery?.customerName || 'Customer'}</p>
                <p className="text-[#6B7280] text-[11px]">{delivery?.deliveryAddress || 'Address on file'}</p>
              </div>

              {delivery?.customerPhone && (
                <a
                  href={`tel:${delivery.customerPhone}`}
                  className="mt-3 flex items-center justify-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] py-2.5 text-xs font-bold text-[#F97316] hover:bg-[#FFF7ED] transition"
                >
                  <Phone className="h-3.5 w-3.5 text-[#F97316]" />
                  <span>Call Customer ({delivery.customerPhone})</span>
                </a>
              )}
            </div>

            {/* Order Items & Checklist Card */}
            <div className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-[#F97316]" />
                  <h3 className="text-xs font-bold text-ink">Package Verification</h3>
                </div>
                <span className="text-[11px] text-[#6B7280]">{delivery?.items?.length || 0} items</span>
              </div>

              <div className="divide-y divide-[#E5E7EB]/50 text-xs">
                {(delivery?.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => toggleCheckItem(idx)}
                    className="flex cursor-pointer items-center justify-between py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`grid h-5 w-5 place-items-center rounded-lg border transition ${
                          checkedItems[idx]
                            ? 'border-[#F97316] bg-gradient-to-r from-[#F97316] to-[#EA580C] text-ink'
                            : 'border-[#E5E7EB] bg-[#FFFFFF]'
                        }`}
                      >
                        {checkedItems[idx] && <Check className="h-3 w-3" />}
                      </div>
                      <div>
                        <p className="font-semibold text-ink">{item.name}</p>
                        <p className="text-[10px] text-[#6B7280]">
                          Qty: {item.quantity} {item.unit ? `• ${item.unit}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-ink">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>

              {/* Payment Status Summary */}
              <div className="mt-3 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-ink">Bill Total: {formatCurrency(delivery?.totalAmount ?? 0)}</p>
                  <p className="text-[10px] text-[#6B7280] capitalize">
                    Method: {isCod ? 'Cash on Delivery (Collect Cash)' : 'Paid Online'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                    isPaid
                      ? 'bg-emerald-950/60 border-[#16A34A]/30 text-[#16A34A]'
                      : 'bg-amber-950/60 border-amber-600/30 text-[#D97706]'
                  }`}
                >
                  {isPaid ? 'Paid' : 'Payment Pending'}
                </span>
              </div>
            </div>

            {/* Cash Collection Alert for COD */}
            {isCod && !isPaid && status === 'out_for_delivery' && (
              <div className="rounded-3xl border border-amber-500/50 bg-[#FFFFFF] p-4 shadow-sm text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-400 mb-1">
                  <DollarSign className="h-4 w-4 text-amber-400" />
                  <span>Cash Collection Required</span>
                </div>
                <p className="text-[#6B7280] text-[11px] mb-3">
                  Please collect {formatCurrency(delivery.totalAmount)} from customer before handing over the parcel.
                </p>
                <Button
                  variant="primary"
                  full
                  disabled={actionLoading}
                  className="bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-ink font-bold py-2.5"
                  onClick={handleCollectPayment}
                >
                  {actionLoading ? 'Collecting…' : `Collect Cash: ${formatCurrency(delivery.totalAmount)}`}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Bottom Action Progression Button */}
      {status !== 'completed' && (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-[#E5E7EB] bg-[#FFFFFF]/95 p-4 backdrop-blur shadow-up">
          {status === 'ready' && !hasArrivedAtShop && (
            <Button
              variant="primary"
              full
              disabled={actionLoading}
              className="bg-gradient-to-r from-[#F97316] to-[#EA580C] py-3.5 text-sm font-bold shadow-md"
              onClick={handleConfirmArrival}
            >
              {actionLoading ? 'Confirming…' : 'I Have Arrived at Merchant Store'}
            </Button>
          )}

          {status === 'ready' && hasArrivedAtShop && (
            <Button
              variant="primary"
              full
              disabled={actionLoading}
              className="bg-gradient-to-r from-[#F97316] to-[#EA580C] py-3.5 text-sm font-bold shadow-md"
              onClick={handleConfirmPickup}
            >
              {actionLoading ? 'Confirming…' : 'Received from Merchant / Confirm Pickup'}
            </Button>
          )}

          {status === 'picked_up' && (
            <Button
              variant="primary"
              full
              disabled={actionLoading}
              className="bg-gradient-to-r from-[#F97316] to-[#EA580C] py-3.5 text-sm font-bold shadow-md"
              onClick={handleStartDelivery}
            >
              {actionLoading ? 'Starting…' : 'Start Delivery to Customer'}
            </Button>
          )}

          {status === 'out_for_delivery' && (
            <Button
              variant="primary"
              full
              disabled={actionLoading || (isCod && !isPaid)}
              className={`py-3.5 text-sm font-bold shadow-md ${
                isCod && !isPaid
                  ? 'bg-[#FFF7ED] text-[#6B7280] border border-[#E5E7EB] cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#16A34A] to-emerald-600 hover:brightness-110 text-ink'
              }`}
              onClick={handleCompleteDelivery}
            >
              {actionLoading
                ? 'Completing…'
                : isCod && !isPaid
                ? 'Collect Cash First to Complete'
                : 'Confirm Delivery'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
