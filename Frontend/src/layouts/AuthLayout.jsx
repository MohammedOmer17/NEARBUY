import { Link, Outlet } from 'react-router-dom'
import { ShoppingBag, Store, Bike } from 'lucide-react'
import { ROUTES } from '../config/routes'

export default function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,_#ffedd5_0%,_#fff7ed_50%,_#ffffff_100%)] p-4 text-ink">
      <div className="flex w-full max-w-md flex-col">
        <div className="px-6 pb-6 pt-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient shadow-float">
            <ShoppingBag className="h-7 w-7 text-white" />
          </div>
          <h1 className="nearbuy-heading font-brand mt-4 text-3xl font-black tracking-tight text-ink" data-brand="nearbuy">NearBuy</h1>
          <p className="mt-1 text-sm font-semibold text-subtext">Local shopping, made easy.</p>
        </div>

        <main className="rounded-[28px] border border-line bg-white px-6 py-7 shadow-card sm:px-8">
          <Outlet />

          <div className="mt-7 border-t border-line pt-5">
            <p className="text-center text-[10px] font-bold uppercase tracking-[0.16em] text-[#6B7280]">
              Or continue as
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-3">
              <Link
                to={ROUTES.ownerLogin}
                className="flex items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-xs font-bold text-ink transition hover:border-[#F97316] hover:bg-[#FFF7ED]"
              >
                <Store className="h-4 w-4 text-[#F97316]" />
                <span>Shop Owner</span>
              </Link>
              <Link
                to={ROUTES.captainLogin}
                className="flex items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-xs font-bold text-ink transition hover:border-[#F97316] hover:bg-[#FFF7ED]"
              >
                <Bike className="h-4 w-4 text-[#EA580C]" />
                <span>Delivery Partner</span>
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
