import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CalendarDays, PackageCheck, Wallet } from 'lucide-react'
import { captainApi } from '../../services/api'
import { formatDate } from '../../utils/format'
import PageHeader from '../../components/shared/PageHeader'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Skeleton from '../../components/ui/Skeleton'

export default function CaptainEarningsPage() {
  const [deliveries, setDeliveries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const history = await captainApi.deliveryHistory()
      setDeliveries(Array.isArray(history) ? history : [])
    } catch (loadError) {
      setError(loadError)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const completedDeliveries = deliveries.filter((delivery) => delivery.orderStatus === 'completed')

  return (
    <div className="min-h-screen pb-12 text-ink">
      <PageHeader title="Earnings & history" back={false} showCart={false} />

      <div className="mx-auto max-w-4xl space-y-4 p-4">
        <section className="flex items-start gap-3 rounded-card border border-brand-100 bg-brand-50 p-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-600">
            <Wallet className="h-5 w-5" aria-hidden />
          </div>
          <div>
            <h2 className="font-bold text-ink">Payout totals unavailable</h2>
            <p className="mt-1 text-sm leading-6 text-subtext">
              The current delivery service provides delivery history but not captain payout amounts.
              Earnings are not estimated from order totals.
            </p>
          </div>
        </section>

        {error && <ErrorState error={error} onRetry={loadHistory} title="Could not load delivery history" />}

        <section className="rounded-card border border-line bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-subtext">Completed deliveries</p>
              <div className="mt-1 text-3xl font-extrabold text-ink">
                {loading && deliveries.length === 0 ? (
                  <Skeleton className="h-8 w-16" />
                ) : error ? '—' : completedDeliveries.length}
              </div>
            </div>
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <PackageCheck className="h-5 w-5" aria-hidden />
            </div>
          </div>
        </section>

        <section className="rounded-card border border-line bg-white p-4 shadow-card">
          <h2 className="font-bold text-ink">Recent completed deliveries</h2>
          {loading && deliveries.length === 0 ? (
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-center justify-between gap-3 border-b border-line py-3" aria-hidden="true">
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
          ) : error ? (
            <p className="mt-3 text-sm text-subtext">History could not be displayed.</p>
          ) : completedDeliveries.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No completed deliveries yet"
              text="Completed deliveries will appear here."
            />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {completedDeliveries.slice(0, 20).map((delivery, index) => {
                const id = delivery.orderId || delivery.id || delivery._id
                const date = delivery.completedAt || delivery.updatedAt || delivery.createdAt
                return (
                  <li key={id || index} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        Order {id ? `#${String(id).slice(-8).toUpperCase()}` : ''}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-subtext">{delivery.shopName || 'Shop'}</p>
                    </div>
                    <time className="shrink-0 text-xs text-subtext">
                      {date ? formatDate(date) : 'Date unavailable'}
                    </time>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {!loading && error && (
          <p role="status" className="flex items-center gap-2 text-xs text-subtext">
            <AlertCircle className="h-4 w-4" aria-hidden />
            Delivery records may be temporarily unavailable.
          </p>
        )}
      </div>
    </div>
  )
}
