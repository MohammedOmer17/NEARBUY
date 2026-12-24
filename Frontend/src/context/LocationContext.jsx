import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { MapPin, Navigation, X } from 'lucide-react'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import { locationApi } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import {
  getPosition,
  geoErrorMessage,
  isValidCoordinate,
} from '../utils/geo'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'

const LocationContext = createContext(null)

const STORAGE_KEY = 'nearbuy_customer_location'
const DELIVERY_ADDRESS_KEY = 'nearbuy:lastDeliveryAddress'
const isValidPincode = (value) => /^[1-9]\d{5}$/.test(String(value || '').trim())

export function LocationProvider({ children }) {
  const { customer, updateCustomer } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [pincodeQuery, setPincodeQuery] = useState('')
  const [addressSuggestions, setAddressSuggestions] = useState([])

  // 1. Initial location resolution:
  // Priority: Customer saved location from backend profile -> LocalStorage cached location
  const [localLoc, setLocalLoc] = useState(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
      const hasCoordinates = isValidCoordinate(cached?.latitude, cached?.longitude)
      const pincode = isValidPincode(cached?.pincode) ? cached.pincode : ''
      if (cached && (hasCoordinates || pincode)) {
        const savedAddr = localStorage.getItem(DELIVERY_ADDRESS_KEY)
        return {
          latitude: hasCoordinates ? Number(cached.latitude) : null,
          longitude: hasCoordinates ? Number(cached.longitude) : null,
          label: cached.label || '',
          address: cached.address || savedAddr || '',
          locality: cached.locality || '',
          pincode,
          accuracy: cached.accuracy || null,
          updatedAt: cached.updatedAt || null,
        }
      }
    } catch {
      // ignore
    }
    return null
  })

  // Synchronize when customer profile updates
  useEffect(() => {
    const saved = customer?.location
    const hasCoordinates = isValidCoordinate(saved?.latitude, saved?.longitude)
    const pincode = isValidPincode(saved?.pincode) ? saved.pincode : ''
    if (hasCoordinates || pincode) {
      const label = saved.label || 'Saved location'
      const address = customer.address || saved.address || ''
      setLocalLoc({
        latitude: hasCoordinates ? Number(saved.latitude) : null,
        longitude: hasCoordinates ? Number(saved.longitude) : null,
        label,
        address,
        locality: label,
        pincode,
        updatedAt: customer.locationUpdatedAt || null,
      })
    }
  }, [customer?.location?.latitude, customer?.location?.longitude, customer?.location?.pincode, customer?.locationUpdatedAt, customer?.address])

  const location = useMemo(() => {
    if (!localLoc) return null
    return isValidCoordinate(localLoc.latitude, localLoc.longitude) ||
      isValidPincode(localLoc.pincode)
      ? localLoc
      : null
  }, [localLoc])

  // Save location to state, localStorage, and backend (if logged in)
  const commitLocation = useCallback(
    async (lat, lng, label, address, pincode, accuracy = null) => {
      const hasCoordinates = isValidCoordinate(lat, lng)
      const resolvedPincode = isValidPincode(pincode) ? pincode.trim() : ''
      if (!hasCoordinates && !resolvedPincode) {
        setError('Select a location with a valid PIN code or coordinates.')
        return
      }

      const resolvedLabel = label || 'Current location'
      const resolvedAddress = address || ''
      const now = new Date().toISOString()
      const newLoc = {
        latitude: hasCoordinates ? Number(lat) : null,
        longitude: hasCoordinates ? Number(lng) : null,
        label: resolvedLabel,
        address: resolvedAddress,
        pincode: resolvedPincode,
        accuracy: accuracy ? Math.round(accuracy) : null,
        updatedAt: now,
      }

      setLocalLoc(newLoc)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newLoc))
        localStorage.setItem(DELIVERY_ADDRESS_KEY, resolvedAddress)
      } catch {
        // ignore storage error
      }

      // If customer is authenticated, sync to profile
      let profileSyncFailed = false
      if (customer) {
        try {
          await locationApi.update(
            newLoc.latitude,
            newLoc.longitude,
            resolvedAddress,
            resolvedPincode,
          )
          updateCustomer({
            location: {
              latitude: newLoc.latitude,
              longitude: newLoc.longitude,
              pincode: resolvedPincode || null,
            },
            address: resolvedAddress,
            locationUpdatedAt: now,
          })
        } catch (syncError) {
          profileSyncFailed = true
          console.error('Failed to sync customer location:', syncError)
        }
      }

      setOpen(false)
      if (profileSyncFailed) {
        toast.error('Location is set on this device, but could not be saved to your account.')
      } else {
        toast.success(`Location set: ${resolvedLabel}`)
      }
    },
    [customer, toast, updateCustomer]
  )

  // Browser Geolocation Detection with Reverse Geocoding
  const detectAndSave = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const pos = await getPosition()
      const { latitude, longitude, accuracy } = pos.coords
      if (!isValidCoordinate(latitude, longitude)) {
        throw new Error('Received an invalid coordinate pair from device GPS.')
      }

      let resolvedLabel = null
      let resolvedAddress = null
      let resolvedPincode = null

      // Attempt reverse geocoding via backend Maps service
      try {
        const geoData = await locationApi.reverseGeocode(latitude, longitude)
        if (geoData) {
          resolvedLabel = geoData.label || geoData.locality
          resolvedAddress = geoData.address || geoData.formattedAddress
          resolvedPincode = geoData.pincode
        }
      } catch (geoErr) {
        console.warn('Backend reverse geocode fallback:', geoErr)
      }

      if (!resolvedAddress) {
        resolvedLabel = 'Current location'
      }

      await commitLocation(latitude, longitude, resolvedLabel, resolvedAddress, resolvedPincode, accuracy)
    } catch (e) {
      setError(e?.response ? getErrorMessage(e) : geoErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }, [commitLocation])

  const saveManualAddress = useCallback(async () => {
    const address = searchQuery.trim()
    if (!address) {
      setError('Enter your delivery address details.')
      return
    }
    if (pincodeQuery && !isValidPincode(pincodeQuery)) {
      setError('Enter a valid six-digit PIN code.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const matches = await locationApi.searchAddress(address, location?.latitude, location?.longitude)
      const match = matches[0]
      if (!match?.latitude || !match?.longitude) {
        setError('No coordinates matched that address. Try a more specific address.')
        return
      }
      await commitLocation(
        match.latitude,
        match.longitude,
        match.label || 'Delivery address',
        match.address || address,
        pincodeQuery || match.pincode,
        null,
      )
    } finally {
      setBusy(false)
    }
  }, [commitLocation, location, pincodeQuery, searchQuery])

  useEffect(() => {
    const query = searchQuery.trim()
    if (query.length < 3) {
      setAddressSuggestions([])
      return
    }
    const timeoutId = window.setTimeout(async () => {
      try {
        const suggestions = await locationApi.searchAddress(query, location?.latitude, location?.longitude)
        setAddressSuggestions(suggestions)
      } catch {
        setAddressSuggestions([])
      }
    }, 350)
    return () => window.clearTimeout(timeoutId)
  }, [searchQuery, location?.latitude, location?.longitude])

  // Auto-detect if browser permission was already granted and no location cached
  useEffect(() => {
    if (localLoc) return
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (status.state === 'granted') {
            detectAndSave()
          }
        })
        .catch(() => {})
    }
  }, [localLoc, detectAndSave])

  const value = useMemo(
    () => ({
      location,
      openSheet: () => {
        setError('')
        setSearchQuery(location?.address || '')
        setPincodeQuery(location?.pincode || '')
        setOpen(true)
      },
      setManualLocation: saveManualAddress,
      detectLocation: detectAndSave,
      commitLocation,
    }),
    [location, saveManualAddress, detectAndSave, commitLocation]
  )

  return (
    <LocationContext.Provider value={value}>
      {children}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={location ? 'Change your location' : 'Set your location'}
        footer={
          <Button full variant="ghost" onClick={() => setOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-mute leading-relaxed">
                NearBuy uses your selected device location to discover and estimate straight-line distances to nearby shops.
              </p>
              {location?.address && (
                <p className="mt-1 text-[11px] font-semibold text-brand-700 bg-brand-50/60 px-2 py-0.5 rounded-md inline-block">
                  Current: {location.address}
                </p>
              )}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="space-y-1 rounded-xl border border-danger/20 bg-danger-50 p-3 text-xs text-danger"
            >
              <p className="font-semibold">{error}</p>
            </div>
          )}

          <Button
            full
            loading={busy}
            onClick={detectAndSave}
            className="flex items-center justify-center gap-2 text-xs font-bold"
          >
            <Navigation className="h-4 w-4" />
            {busy ? 'Detecting your location…' : 'Use my current location'}
          </Button>

          <div className="space-y-2">
            <label htmlFor="manual-delivery-address" className="block text-xs font-semibold text-ink">
              Delivery address details
            </label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3 h-4 w-4 text-mute" aria-hidden />
              <textarea
                id="manual-delivery-address"
                rows={3}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Apartment, street, landmark"
                className="w-full resize-y rounded-control border border-line bg-white py-2.5 pl-10 pr-9 text-sm text-ink outline-none placeholder:text-mute focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear address details"
                  className="absolute right-2 top-2 rounded-full p-1 text-subtext hover:bg-gray-100 hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {addressSuggestions.length > 0 && (
                <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-lg">
                  {addressSuggestions.map((suggestion, index) => (
                    <button
                      type="button"
                      key={`${suggestion.latitude}-${suggestion.longitude}-${index}`}
                      onClick={() => {
                        setSearchQuery(suggestion.address || suggestion.label)
                        setPincodeQuery(suggestion.pincode || '')
                        setAddressSuggestions([])
                      }}
                      className="block w-full px-3 py-2 text-left text-xs text-ink hover:bg-brand-50"
                    >
                      {suggestion.address || suggestion.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincodeQuery}
              onChange={(event) => setPincodeQuery(event.target.value.replace(/\D/g, ''))}
              placeholder="PIN code (optional)"
              aria-label="PIN code"
              className="w-full rounded-control border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none placeholder:text-mute focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
            <p className="text-xs leading-5 text-subtext">
              Address suggestions use NearBuy's backend geocoding service and may require a Geoapify API key.
            </p>
            <Button
              full
              variant="soft"
              loading={busy}
              disabled={!isValidCoordinate(location?.latitude, location?.longitude)}
              onClick={saveManualAddress}
            >
              Save address details
            </Button>
          </div>
        </div>
      </Modal>
    </LocationContext.Provider>
  )
}

export const useLocation = () => useContext(LocationContext)

