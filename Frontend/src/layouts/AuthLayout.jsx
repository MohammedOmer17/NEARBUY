import { Outlet } from 'react-router-dom'
import BrandLogo from '../components/shared/BrandLogo'

export default function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,_#ffedd5_0%,_#fff7ed_50%,_#ffffff_100%)] p-4 text-ink">
      <div className="flex w-full max-w-md flex-col">
        <div className="px-6 pb-6 pt-6 text-center">
          <BrandLogo className="mx-auto h-14 w-14 object-contain" />
          <h1 className="nearbuy-heading font-brand mt-4 text-3xl font-black tracking-tight text-ink" data-brand="nearbuy">NearBuy</h1>
          <p className="mt-1 text-sm font-semibold text-subtext">Local shopping, made easy.</p>
        </div>

        <main className="rounded-[28px] border border-line bg-white px-6 py-7 shadow-card sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
