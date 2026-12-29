import Skeleton from './Skeleton'

export function ProductCardSkeleton() {
  return (
    <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-line bg-white p-3 shadow-card" aria-hidden="true">
      <div>
        <Skeleton className="aspect-square w-full rounded-xl" />
        <Skeleton className="mt-3 h-4 w-11/12" />
        <Skeleton className="mt-1.5 h-4 w-3/4" />
        <Skeleton className="mt-2 h-3 w-1/3" />
        <Skeleton className="mt-2 h-3 w-1/2" />
      </div>
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line/60 pt-2">
        <Skeleton className="h-3 w-2/5" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
    </article>
  )
}

export function ProductGridSkeleton({ count = 6, className = '' }) {
  return (
    <div
      className={`grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5 ${className}`}
      aria-busy="true"
      aria-label="Loading products"
    >
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  )
}

export function ShopCardSkeleton({ className = '' }) {
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card ${className}`}
      aria-hidden="true"
    >
      <Skeleton className="h-24 w-full rounded-none" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  )
}

export function ShopInfoSkeleton() {
  return (
    <div
      className="flex items-center gap-3.5 rounded-2xl border border-line bg-white p-4 shadow-card"
      aria-hidden="true"
    >
      <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  )
}

export function OrderCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-card" aria-hidden="true">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-2/5" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line/60 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
          <Skeleton className="h-3 w-28" />
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
    </div>
  )
}

export function OrderDetailSkeleton() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-label="Loading order details">
      <div className="rounded-2xl border border-line bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <Skeleton className="mt-4 h-20 w-full rounded-xl" />
      </div>
      <div className="rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-4 h-14 w-full rounded-xl" />
        <Skeleton className="mt-2 h-14 w-full rounded-xl" />
        <Skeleton className="mt-4 h-10 w-full rounded-xl" />
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
    </div>
  )
}

export function ProductDetailSkeleton() {
  return (
    <div className="space-y-4 px-4 pt-3" aria-busy="true" aria-label="Loading product details">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
      <div className="flex flex-col items-center rounded-3xl border border-line bg-white p-6">
        <Skeleton className="aspect-square w-full max-w-[240px] rounded-2xl" />
        <div className="mt-4 flex gap-1.5">
          {[0, 1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-1.5 w-1.5 rounded-full" />
          ))}
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-7 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-7 w-1/3 rounded-lg" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-1/2" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
            <div className="space-y-2">
              <Skeleton className="h-5 w-14" />
              <Skeleton className="h-8 w-16 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CheckoutSkeleton() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-label="Loading checkout">
      <div className="rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-3 h-3 w-4/5" />
        <Skeleton className="mt-2 h-10 w-full rounded-xl" />
      </div>
      <div className="rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        {[0, 1].map((item) => (
          <div key={item} className="mt-4 flex items-center gap-3">
            <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="h-7 w-16 rounded-xl" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-4 h-10 w-full rounded-xl" />
        <Skeleton className="mt-3 h-10 w-full rounded-xl" />
      </div>
    </div>
  )
}

export function NotificationCardSkeleton() {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3.5" aria-hidden="true">
      <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
      <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
    </div>
  )
}

export function CartPanelSkeleton() {
  return (
    <div className="flex-1 space-y-4 overflow-hidden px-5 py-4" aria-busy="true" aria-label="Loading cart">
      {[0, 1, 2].map((item) => (
        <div key={item} className="flex items-center gap-3 border-b border-line/60 py-3">
          <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-4 w-1/3" />
          </div>
          <Skeleton className="h-8 w-20 shrink-0 rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  )
}

export function OwnerProductRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-card" aria-hidden="true">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3 w-3/5" />
          <Skeleton className="h-3 w-2/5" />
        </div>
      </div>
      <div className="shrink-0 space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-7 w-16 rounded-lg" />
      </div>
    </div>
  )
}

export function CaptainHistoryCardSkeleton() {
  return (
    <div className="space-y-3 rounded-3xl border border-line bg-white p-4 shadow-card" aria-hidden="true">
      <div className="flex items-center justify-between border-b border-line pb-2.5">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3 w-28" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="h-3 w-3/4" />
      <Skeleton className="h-3 w-2/3" />
      <div className="flex justify-between border-t border-line pt-3">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  )
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading profile">
      <div className="flex items-center gap-4 rounded-3xl border border-line bg-white p-5">
        <Skeleton className="h-16 w-16 shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
      </div>
      {[0, 1, 2].map((section) => (
        <div key={section} className="space-y-3 rounded-3xl border border-line bg-white p-5">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
        </div>
      ))}
    </div>
  )
}

export function OwnerOrderSkeleton() {
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-card" aria-hidden="true">
      <div className="flex items-start justify-between gap-3 border-b border-line pb-2.5">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-3 w-4/5" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="flex items-center justify-between border-t border-line pt-2">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="flex gap-2 pt-1">
        <Skeleton className="h-9 flex-1 rounded-xl" />
        <Skeleton className="h-9 flex-1 rounded-xl" />
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="mt-3 h-8 w-1/2" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((item) => (
          <div key={item} className="rounded-2xl border border-line bg-white p-3.5">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="mt-3 h-6 w-1/3" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white p-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex justify-between border-t border-line pt-3">
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-36" />
            </div>
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading sales analytics">
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="flex min-h-32 flex-col justify-between rounded-3xl border border-line bg-white p-4">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="mt-4 h-7 w-2/3" />
            <Skeleton className="mt-3 h-3 w-1/2" />
          </div>
        ))}
      </div>
      <div className="rounded-3xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        <div className="mt-5 flex h-36 items-end gap-2">
          {[45, 70, 55, 85, 60, 75, 40].map((height, index) => (
            <Skeleton key={index} className="flex-1 rounded-t-lg rounded-b-none" height={`${height}%`} />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="flex items-center gap-2.5 rounded-2xl border border-line bg-white p-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-3xl border border-line bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center justify-between border-t border-line pt-3">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function CaptainMissionSkeleton() {
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-hidden="true">
      <div className="flex justify-between border-b border-line pb-2">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-16" />
      </div>
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-2/3" />
      <div className="flex justify-between border-t border-line pt-2">
        <Skeleton className="h-3 w-1/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-10 w-full rounded-xl" />
    </div>
  )
}

export function DeliveryDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#FFF7ED] pb-28" aria-busy="true" aria-label="Loading delivery mission">
      <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <div className="mx-auto max-w-4xl space-y-4 p-4">
        <div className="overflow-hidden rounded-3xl border border-line bg-white">
          <div className="space-y-2 border-b border-line p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-64 w-full rounded-none sm:h-72" />
        </div>
        <div className="rounded-3xl border border-line bg-white p-4">
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="mt-4 h-8 w-full rounded-full" />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        </div>
        <div className="space-y-3 rounded-3xl border border-line bg-white p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}
