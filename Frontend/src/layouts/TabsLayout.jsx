import { NavLink, Outlet } from 'react-router-dom'
import { Home, ReceiptText, User, ShoppingBag, ShoppingCart } from 'lucide-react'
import CartBar from '../components/shared/CartBar'
import { useCart } from '../context/CartContext'
import { ROUTES } from '../config/routes'

const MOBILE_TABS = [
  { to: ROUTES.home, label: 'Home', icon: Home },
  { to: ROUTES.orders, label: 'Orders', icon: ReceiptText },
  { to: ROUTES.profile, label: 'Profile', icon: User },
]

const DESKTOP_NAV = [
  { to: ROUTES.home, label: 'Home', icon: Home },
  { to: ROUTES.orders, label: 'Orders', icon: ReceiptText },
  { to: ROUTES.profile, label: 'Profile', icon: User },
]

export default function TabsLayout() {
  const { itemCount, openCart } = useCart()
  const hasCart = itemCount > 0

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:flex-row">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-line bg-white p-5 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-gradient shadow-float">
              <ShoppingBag className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="nearbuy-heading font-brand text-xl font-black tracking-tight text-ink" data-brand="nearbuy">NearBuy</span>
            </div>
          </div>

          <nav className="space-y-1.5" aria-label="Desktop Main Navigation">
            {DESKTOP_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={label}
                to={to}
                end={to === ROUTES.home}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-all duration-150 ${
                    isActive
                      ? 'border border-brand-100 bg-brand-50 text-brand-700'
                      : 'text-subtext hover:bg-gray-50 hover:text-ink'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}

            <button
              type="button"
              onClick={openCart}
              className="flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-bold text-subtext transition hover:bg-gray-50 hover:text-ink"
            >
              <div className="flex items-center gap-3">
                <ShoppingCart className="h-5 w-5 shrink-0" />
                <span>Cart</span>
              </div>
              {itemCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-gradient px-1.5 text-xs font-bold text-white shadow">
                  {itemCount}
                </span>
              )}
            </button>
          </nav>
        </div>
        <p className="border-t border-line pt-4 text-xs text-subtext">Shop local with NearBuy</p>
      </aside>

      <main className="flex min-h-screen flex-1 flex-col bg-canvas">
        <div className={`mx-auto w-full max-w-md flex-1 lg:max-w-5xl ${hasCart ? 'pb-[calc(8.75rem+env(safe-area-inset-bottom))] lg:pb-8' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-8'}`}>
          <Outlet />
        </div>

        {hasCart && (
          <div className="lg:hidden">
            <CartBar />
          </div>
        )}

        <nav
          className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-md border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Mobile Main Navigation"
        >
          {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === ROUTES.home}
              className={({ isActive }) =>
                `flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-bold transition-all duration-150 ${
                  isActive ? 'text-brand-600' : 'text-subtext hover:text-ink'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </main>
    </div>
  )
}
