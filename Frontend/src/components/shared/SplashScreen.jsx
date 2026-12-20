import { MapPin, ShoppingBag } from 'lucide-react'

export default function SplashScreen() {
  return (
    <div
      className="fixed inset-0 z-[100] grid min-h-dvh place-items-center overflow-hidden bg-canvas"
      role="status"
      aria-label="Loading NearBuy"
    >
      <div className="flex flex-col items-center px-6 text-center">
        <div className="splash-mark relative mb-7 grid h-28 w-28 place-items-center">
          <span className="splash-ring absolute inset-0 rounded-full border border-brand-200" />
          <span className="splash-ring splash-ring-delayed absolute inset-2 rounded-full border border-brand-200" />
          <div className="splash-shimmer relative grid h-20 w-20 place-items-center rounded-[1.75rem] bg-brand-gradient text-white shadow-float">
            <MapPin className="absolute -top-2 -right-2 h-9 w-9 fill-brand-600 text-brand-600" strokeWidth={1.8} />
            <ShoppingBag className="relative z-10 h-9 w-9 text-white" strokeWidth={1.8} />
          </div>
        </div>
        <h1 className="splash-wordmark text-4xl font-extrabold tracking-tight text-ink">Near<span className="text-brand-600">Buy</span></h1>
        <p className="mt-2 text-sm font-medium text-subtext">Local shopping, made easy.</p>
        <div className="mt-8 h-1.5 w-40 overflow-hidden rounded-full bg-brand-100" aria-hidden="true">
          <div className="splash-progress h-full origin-left rounded-full bg-brand-gradient" />
        </div>
      </div>
    </div>
  )
}
