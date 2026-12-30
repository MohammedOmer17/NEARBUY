import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOwnerAuth } from '../context/OwnerAuthContext'
import { useCaptainAuth } from '../context/CaptainAuthContext'
import { ROUTES } from '../config/routes'
import SplashScreen from '../components/shared/SplashScreen'

const MIN_SPLASH_DURATION = 1800

function useSplashVisible(status) {
  const [minimumElapsed, setMinimumElapsed] = useState(status !== 'loading')

  useEffect(() => {
    if (minimumElapsed) return
    const timeout = setTimeout(() => setMinimumElapsed(true), MIN_SPLASH_DURATION)
    return () => clearTimeout(timeout)
  }, [minimumElapsed])

  return status === 'loading' || !minimumElapsed
}

export function Splash() {
  return <SplashScreen />
}

export function EntryRoute() {
  const { status } = useAuth()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.home} replace />

  const ownerSession = window.localStorage.getItem('nearbuy_owner_token')
  const captainSession = window.localStorage.getItem('nearbuy_captain_token')
  if (ownerSession && !captainSession) return <Navigate to={ROUTES.ownerDashboard} replace />
  if (captainSession && !ownerSession) return <Navigate to={ROUTES.captainHome} replace />
  return <Navigate to={ROUTES.login} replace />
}

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'guest') return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function GuestRoute() {
  const { status } = useAuth()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.home} replace />
  return <Outlet />
}

export function OwnerProtectedRoute() {
  const { status } = useOwnerAuth()
  const location = useLocation()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'guest') return <Navigate to={ROUTES.ownerLogin} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function OwnerGuestRoute() {
  const { status } = useOwnerAuth()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.ownerDashboard} replace />
  return <Outlet />
}

export function CaptainProtectedRoute() {
  const { status } = useCaptainAuth()
  const location = useLocation()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'guest') return <Navigate to={ROUTES.captainLogin} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function CaptainGuestRoute() {
  const { status } = useCaptainAuth()
  if (useSplashVisible(status)) return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.captainHome} replace />
  return <Outlet />
}
