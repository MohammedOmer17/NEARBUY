import { useEffect, useMemo, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import { AlertCircle, Clock, LocateFixed, MapPin, Minus, Plus } from 'lucide-react'
import { formatDistance, formatDuration, isValidCoordinate } from '../../utils/geo'
import Skeleton from '../ui/Skeleton'

const OPEN_FREE_MAP_STYLE = 'https://tiles.openfreemap.org/styles/bright'

function markerElement(type, label) {
  const element = document.createElement('div')
  element.style.cssText =
    'display:grid;width:32px;height:32px;place-items:center;border-radius:9999px;border:2px solid white;color:white;font-size:12px;font-weight:800;box-shadow:0 4px 12px rgba(15,23,42,.25)'
  element.style.background = type === 'captain' ? '#f97316' : type === 'shop' ? '#ea580c' : '#16a34a'
  element.title = label
  element.textContent = type === 'captain' ? 'C' : type === 'shop' ? 'S' : 'D'
  return element
}

export default function DeliveryMap({
  captain = null,
  shop = null,
  customer = null,
  route = null,
  activeLeg = 'captain_to_shop',
  orderStatus = 'ready',
  distance = null,
  duration = null,
  isOutOfRange = false,
  gpsActive = false,
  gpsError = null,
  height = 'h-64 sm:h-72',
  className = '',
  title = '',
  showGoogleNavButton = false,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const maplibreRef = useRef(null)
  const markersRef = useRef([])
  const [ready, setReady] = useState(false)
  const [mapError, setMapError] = useState('')

  const captainLat = captain?.latitude ?? captain?.location?.latitude
  const captainLng = captain?.longitude ?? captain?.location?.longitude
  const shopLat = shop?.latitude ?? shop?.location?.latitude
  const shopLng = shop?.longitude ?? shop?.location?.longitude
  const customerLat = customer?.latitude ?? customer?.location?.latitude
  const customerLng = customer?.longitude ?? customer?.location?.longitude
  const hasCaptain = isValidCoordinate(captainLat, captainLng)
  const hasShop = isValidCoordinate(shopLat, shopLng)
  const hasCustomer = isValidCoordinate(customerLat, customerLng)
  const routeCoordinates = route?.coordinates || route?.route?.coordinates || []

  const points = useMemo(() => {
    const result = []
    if (hasCaptain) result.push([Number(captainLng), Number(captainLat)])
    if (hasShop) result.push([Number(shopLng), Number(shopLat)])
    if (hasCustomer) result.push([Number(customerLng), Number(customerLat)])
    if (result.length === 0 && Array.isArray(routeCoordinates)) {
      routeCoordinates.forEach((point) => {
        if (isValidCoordinate(point[0], point[1])) result.push([Number(point[1]), Number(point[0])])
      })
    }
    return result
  }, [hasCaptain, captainLat, captainLng, hasShop, shopLat, shopLng, hasCustomer, customerLat, customerLng, routeCoordinates])

  useEffect(() => {
    if (!containerRef.current || points.length === 0 || mapRef.current) return
    let map = null
    let active = true
    const initializeMap = async () => {
      try {
        const maplibregl = await import('maplibre-gl')
        if (!active || !containerRef.current) return
        maplibreRef.current = maplibregl
        map = new maplibregl.Map({
          container: containerRef.current,
          style: OPEN_FREE_MAP_STYLE,
          center: points[0],
          zoom: 14,
          attributionControl: true,
        })
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
        map.on('load', () => setReady(true))
        map.on('error', () => setMapError('Map tiles are temporarily unavailable'))
        mapRef.current = map
      } catch {
        if (active) setMapError('Live map could not be initialized')
      }
    }
    initializeMap()
    return () => {
      active = false
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current = []
      try { map?.remove() } catch {}
      if (mapRef.current === map) mapRef.current = null
      setReady(false)
    }
  }, [points.length])

  useEffect(() => {
    const map = mapRef.current
    const maplibregl = maplibreRef.current
    if (!map || !maplibregl || !ready) return
    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = []

    const bounds = new maplibregl.LngLatBounds()
    const addMarker = (latitude, longitude, type, label, popup) => {
      const marker = new maplibregl.Marker({ element: markerElement(type, label) })
        .setLngLat([Number(longitude), Number(latitude)])
        .setPopup(new maplibregl.Popup({ offset: 16 }).setHTML(popup))
        .addTo(map)
      markersRef.current.push(marker)
      bounds.extend([Number(longitude), Number(latitude)])
    }

    if (hasCaptain) addMarker(captainLat, captainLng, 'captain', 'Captain', `<b>${captain?.name || 'Delivery Captain'}</b>`)
    if (hasShop) addMarker(shopLat, shopLng, 'shop', 'Shop', `<b>${shop?.name || 'Shop'}</b><br>${shop?.address || ''}`)
    if (hasCustomer) addMarker(customerLat, customerLng, 'customer', 'Customer', `<b>${customer?.name || 'Customer'}</b><br>${customer?.address || ''}`)

    const lineCoordinates = Array.isArray(routeCoordinates)
      ? routeCoordinates
          .map((point) => [Number(point[1]), Number(point[0])])
          .filter((point) => isValidCoordinate(point[1], point[0]))
      : []

    const routeSourceId = 'nearbuy-route'
    if (map.getSource(routeSourceId)) {
      map.removeLayer('nearbuy-route-layer')
      map.removeSource(routeSourceId)
    }
    if (lineCoordinates.length >= 2) {
      lineCoordinates.forEach((point) => bounds.extend(point))
      map.addSource(routeSourceId, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: lineCoordinates } } })
      map.addLayer({
        id: 'nearbuy-route-layer',
        type: 'line',
        source: routeSourceId,
        paint: {
          'line-color': activeLeg === 'captain_to_shop' ? '#ea580c' : '#0284c7',
          'line-width': 5,
          'line-opacity': 0.9,
        },
      })
    }

    if (bounds.isEmpty()) return
    if (points.length > 1 || lineCoordinates.length > 1) {
      map.fitBounds(bounds, { padding: 36, maxZoom: 16, duration: 500 })
    } else {
      map.easeTo({ center: points[0], zoom: 16 })
    }
  }, [ready, points, routeCoordinates, activeLeg, captain, shop, customer, hasCaptain, hasShop, hasCustomer, captainLat, captainLng, shopLat, shopLng, customerLat, customerLng])

  const formattedDist = !isOutOfRange ? formatDistance(distance) : ''
  const formattedDur = !isOutOfRange ? formatDuration(duration) : ''

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-card ${className}`}>
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
        <div>
          <span className="block text-xs font-black text-ink">{title || (activeLeg === 'captain_to_shop' ? 'Route to Merchant Store' : 'Route to Customer Drop')}</span>
          <span className="block text-[10px] font-medium text-[#6B7280]">
            {activeLeg === 'captain_to_shop' ? `Pickup: ${shop?.name || 'Merchant Shop'}` : `Destination: ${customer?.name || 'Customer'}`}
          </span>
        </div>
        {(formattedDist || formattedDur) && (
          <div className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFF7ED] px-2.5 py-1 text-[11px] font-bold">
            <Clock className="h-3 w-3 text-[#F97316]" />
            {formattedDur}{formattedDur && formattedDist ? ' • ' : ''}{formattedDist}
          </div>
        )}
      </div>
      <div className={`relative w-full ${height} bg-[#FFF7ED]`}>
        {points.length > 0 ? (
          <>
            <div ref={containerRef} className="h-full w-full" />
            {!ready && !mapError && <Skeleton className="absolute inset-0 z-[350] rounded-none" />}
            <button type="button" onClick={() => mapRef.current?.zoomIn()} className="absolute right-3 top-3 z-[400] grid h-8 w-8 place-items-center rounded-xl border border-line bg-white" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
            <button type="button" onClick={() => mapRef.current?.zoomOut()} className="absolute right-3 top-12 z-[400] grid h-8 w-8 place-items-center rounded-xl border border-line bg-white" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
            <button type="button" onClick={() => mapRef.current && points.length && mapRef.current.fitBounds(points, { padding: 36, maxZoom: 16 })} className="absolute right-3 top-[84px] z-[400] grid h-8 w-8 place-items-center rounded-xl border border-line bg-white text-[#F97316]" aria-label="Fit route"><LocateFixed className="h-4 w-4" /></button>
            {gpsError ? (
              <div className="absolute left-3 top-3 z-[400] flex max-w-[210px] items-center gap-1.5 rounded-xl border border-danger/20 bg-danger-50 px-2.5 py-1 text-[10px] text-danger"><AlertCircle className="h-3 w-3" />{gpsError}</div>
            ) : gpsActive ? (
              <div className="absolute left-3 top-3 z-[400] rounded-full border border-line bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#16A34A]">Live GPS Broadcast</div>
            ) : null}
            {mapError && (
              <div className="absolute bottom-3 left-3 z-[400] flex max-w-[240px] items-center gap-1.5 rounded-xl border border-amber-200 bg-white/95 px-2.5 py-1 text-[10px] text-amber-700">
                <AlertCircle className="h-3 w-3" />{mapError}
              </div>
            )}
          </>
        ) : (
          <div className="grid h-full place-items-center px-6 text-center">
            <div><MapPin className="mx-auto h-7 w-7 text-brand-600" /><p className="mt-2 text-sm font-semibold text-ink">Map location unavailable</p><p className="mt-1 text-xs text-subtext">GPS or route coordinates are not available.</p></div>
          </div>
        )}
      </div>
    </div>
  )
}
