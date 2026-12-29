import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PackageCheck,
  Calendar,
  Store,
  MapPin,
  ArrowRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { captainApi } from '../../services/api'
import { ROUTES } from '../../config/routes'
import { formatCurrency, formatDateTime } from '../../utils/format'
import PageHeader from '../../components/shared/PageHeader'
import ErrorState from '../../components/ui/ErrorState'
import { CaptainHistoryCardSkeleton } from '../../components/ui/SkeletonLayouts'

export default function CaptainHistoryPage() {
  const [deliveries, setDeliveries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    captainApi
      .deliveryHistory()
      .then((res) => {
        if (!alive) return
        setDeliveries(Array.isArray(res) ? res : [])
      })
      .catch((loadError) => {
        if (!alive) return
        setError(loadError)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [retryToken])

  const filteredDeliveries = deliveries.filter((d) => {
    if (filter === 'completed') return d.orderStatus === 'completed'
    if (filter === 'active') return ['ready', 'picked_up', 'out_for_delivery'].includes(d.orderStatus)
    return true
  })

  return (
    <div className="pb-24 text-ink">
      <PageHeader title="Delivery History" back={false} />

      <div className="space-y-4 p-4">
        {/* Filter Pills */}
        <div className="flex rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-1">
          {[
            { id: 'all', label: 'All Orders' },
            { id: 'completed', label: 'Completed' },
            { id: 'active', label: 'Active / Transit' },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                filter === id
                  ? 'bg-[#FFFFFF] text-[#F97316] border border-[#F97316]/40 shadow-sm'
                  : 'text-[#6B7280] hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading delivery history">
            {[0, 1, 2].map((item) => <CaptainHistoryCardSkeleton key={item} />)}
          </div>
        ) : error ? (
          <ErrorState
            error={error}
            onRetry={() => {
              setLoading(true)
              setRetryToken((value) => value + 1)
            }}
            title="Could not load delivery history"
          />
        ) : filteredDeliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-8 text-center shadow-card">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280] mb-2">
              <PackageCheck className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-ink">No Deliveries Found</h3>
            <p className="mt-1 text-xs text-[#6B7280] max-w-xs">
              {filter === 'completed'
                ? 'You have not completed any deliveries yet. Accept missions on the home tab to earn.'
                : 'No delivery logs match your selected filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDeliveries.map((delivery) => {
              const id = delivery.orderId || delivery.id
              const isCompleted = delivery.orderStatus === 'completed'
              const payout = 45 // Standard per delivery partner compensation

              return (
                <div
                  key={id}
                  className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card transition hover:border-[#F97316]/50"
                >
                  <div className="flex items-center justify-between border-b border-[#E5E7EB]/50 pb-2.5">
                    <div>
                      <span className="font-mono text-xs font-black text-[#F97316]">
                        #{String(id).slice(-6).toUpperCase()}
                      </span>
                      <p className="text-[10px] text-[#6B7280]">
                        {delivery.createdAt ? formatDateTime(delivery.createdAt) : 'Recent mission'}
                      </p>
                    </div>

                    <div className="text-right">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                          isCompleted
                            ? 'bg-emerald-950/60 border-[#16A34A]/30 text-[#16A34A]'
                            : 'bg-brand-50/60 border-[#F97316]/30 text-[#F97316]'
                        }`}
                      >
                        {delivery.orderStatus.replace(/_/g, ' ')}
                      </span>
                      <p className="text-[10px] font-bold text-[#16A34A] mt-0.5">
                        Earned: {formatCurrency(payout)}
                      </p>
                    </div>
                  </div>

                  {/* Route points */}
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <Store className="h-3.5 w-3.5 shrink-0 text-[#EA580C] mt-0.5" />
                      <div>
                        <p className="font-semibold text-ink">{delivery.shopName || 'Shop'}</p>
                        <p className="text-[10px] text-[#6B7280] truncate max-w-[240px]">
                          {delivery.shopAddress}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316] mt-0.5" />
                      <div>
                        <p className="font-semibold text-ink">{delivery.customerName || 'Customer'}</p>
                        <p className="text-[10px] text-[#6B7280] truncate max-w-[240px]">
                          {delivery.deliveryAddress}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Footer details */}
                  <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB]/50 pt-2.5 text-xs">
                    <span className="text-[11px] text-[#6B7280]">
                      Order Value: <strong className="text-ink">{formatCurrency(delivery.totalAmount)}</strong>
                    </span>

                    <Link
                      to={ROUTES.captainDelivery(id)}
                      className="flex items-center gap-1 text-xs font-bold text-[#F97316] hover:text-[#FB923C] transition-colors"
                    >
                      <span>Mission Info</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
