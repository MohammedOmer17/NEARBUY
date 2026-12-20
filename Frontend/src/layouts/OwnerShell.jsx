import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, ShoppingBag, Package2, BarChart3, Store, UserCircle2 } from 'lucide-react'
import { ROUTES } from '../config/routes'

const MOBILE_NAV = [
  { to: ROUTES.ownerDashboard, label: 'Dashboard', icon: LayoutDashboard },
  { to: ROUTES.ownerOrders, label: 'Orders', icon: ShoppingBag },
  { to: ROUTES.ownerProducts, label: 'Products', icon: Package2 },
  { to: ROUTES.ownerSales, label: 'Analytics', icon: BarChart3 },
  { to: ROUTES.ownerProfile, label: 'Profile', icon: UserCircle2 },
]

const DESKTOP_NAV = [
  { to: ROUTES.ownerDashboard, label: 'Dashboard', icon: LayoutDashboard },
  { to: ROUTES.ownerOrders, label: 'Orders', icon: ShoppingBag },
  { to: ROUTES.ownerProducts, label: 'Products', icon: Package2 },
  { to: ROUTES.ownerSales, label: 'Analytics', icon: BarChart3 },
  { to: ROUTES.ownerProfile, label: 'Profile & payments', icon: Store },
]

export default function OwnerShell() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:flex-row">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-line bg-white p-5 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-gradient shadow-float">
              <Store className="h-5 w-5 text-ink" />
            </div>
            <div>
              <span className="nearbuy-heading font-brand text-xl font-black tracking-tight text-ink" data-brand="nearbuy">NearBuy</span>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-600">Shop owner</span>
            </div>
          </div>

          <nav className="space-y-1.5" aria-label="Owner desktop navigation">
            {DESKTOP_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={label}
                to={to}
                end={to === ROUTES.ownerDashboard}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-all duration-150 ${isActive
                    ? 'border border-brand-100 bg-brand-50 text-brand-700'
                    : 'text-subtext hover:bg-gray-50 hover:text-ink'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-line pt-4">
          <p className="px-2 text-[11px] font-medium text-subtext">NearBuy Partner Portal</p>
        </div>
      </aside>

      <main className="flex min-h-screen flex-1 flex-col bg-canvas">
        <div className="mx-auto w-full max-w-md flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:max-w-6xl lg:pb-8">
          <Outlet />
        </div>

        <nav
          className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-md border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Shop owner mobile navigation"
        >
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={label}
              to={to}
              end={to === ROUTES.ownerDashboard}
              className={({ isActive }) =>
                `flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold transition-all duration-150 ${isActive ? 'text-brand-600' : 'text-subtext hover:text-ink'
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
