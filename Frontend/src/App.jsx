import { useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from './context/ToastContext'
import { AuthProvider } from './context/AuthContext'
import { LocationProvider } from './context/LocationContext'
import { CartProvider } from './context/CartContext'
import { NotificationProvider } from './context/NotificationContext'
import ErrorBoundary from './components/shared/ErrorBoundary'
import SplashScreen from './components/shared/SplashScreen'
import AppRouter from './routes/AppRouter'

export default function App() {
  const [showSplash, setShowSplash] = useState(true)

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setShowSplash(false), reducedMotion ? 0 : 2800)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <BrowserRouter>
      <ErrorBoundary title="NearBuy Application Error" message="Something went wrong while loading NearBuy. Please reload.">
        <ToastProvider>
          <AuthProvider>
            <LocationProvider>
              <CartProvider>
                <NotificationProvider>
                  <AppRouter />
                  {showSplash && <SplashScreen />}
                </NotificationProvider>
              </CartProvider>
            </LocationProvider>
          </AuthProvider>
        </ToastProvider>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
