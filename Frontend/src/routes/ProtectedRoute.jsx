import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOwnerAuth } from '../context/OwnerAuthContext'
import { useCaptainAuth } from '../context/CaptainAuthContext'
import { ROUTES } from '../config/routes'
import RoleSelectionPage from '../features/auth/RoleSelectionPage'

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas text-ink">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden="true" />
        <span className="text-xs font-semibold text-subtext">Restoring your session</span>
      </div>
    </div>
  )
}

export function EntryRoute() {
  const { status } = useAuth()
  if (status === 'loading') return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.home} replace />

  const ownerSession = window.localStorage.getItem('nearbuy_owner_token')
  const captainSession = window.localStorage.getItem('nearbuy_captain_token')
  if (ownerSession && !captainSession) return <Navigate to={ROUTES.ownerDashboard} replace />
  if (captainSession && !ownerSession) return <Navigate to={ROUTES.captainHome} replace />
  return <RoleSelectionPage />
}

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <Splash />
  if (status === 'guest') return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function GuestRoute() {
  const { status } = useAuth()
  if (status === 'loading') return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.home} replace />
  return <Outlet />
}

export function OwnerProtectedRoute() {
  const { status } = useOwnerAuth()
  const location = useLocation()
  if (status === 'loading') return <Splash />
  if (status === 'guest') return <Navigate to={ROUTES.ownerLogin} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function OwnerGuestRoute() {
  const { status } = useOwnerAuth()
  if (status === 'loading') return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.ownerDashboard} replace />
  return <Outlet />
}

export function CaptainProtectedRoute() {
  const { status } = useCaptainAuth()
  const location = useLocation()
  if (status === 'loading') return <Splash />
  if (status === 'guest') return <Navigate to={ROUTES.captainLogin} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function CaptainGuestRoute() {
  const { status } = useCaptainAuth()
  if (status === 'loading') return <Splash />
  if (status === 'authed') return <Navigate to={ROUTES.captainHome} replace />
  return <Outlet />
}
