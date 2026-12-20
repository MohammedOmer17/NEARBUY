import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Store,
  ShoppingBag,
  Package2,
  BarChart3,
  User,
  TrendingUp,
  ArrowRight,
} from 'lucide-react'
import { shopOwnerApi } from '../../services/api'
import { formatCurrency, formatDateTime } from '../../utils/format'
import { ROUTES } from '../../config/routes'
import { getErrorMessage } from '../../services/apiClient'
import Skeleton from '../../components/ui/Skeleton'
import { OrderStatusBadge } from '../../components/shared/StatusBadge'

export default function OwnerDashboardPage() {
  const [state, setState] = useState({
    shop: null,
    owner: null,
    summary: null,
    stats: null,
    orders: [],
    ordersAvailable: false,
    newOrdersCount: null,
    productsCount: null,
    error: '',
    loading: true,
  })

  useEffect(() => {
    let alive = true
    async function fetchDashboard() {
      try {
        const [profileResult, summaryResult, statsResult, ordersResult] = await Promise.allSettled([
          shopOwnerApi.me(),
          shopOwnerApi.salesSummary(),
          shopOwnerApi.salesStatistics(),
          shopOwnerApi.listOrders(),
        ])

        const profile = profileResult.status === 'fulfilled' ? profileResult.value : null
        const summary = summaryResult.status === 'fulfilled' ? summaryResult.value : null
        const stats = statsResult.status === 'fulfilled' ? statsResult.value : null
        const ordersRes = ordersResult.status === 'fulfilled' ? ordersResult.value : []
        const failedResult = [profileResult, summaryResult, statsResult, ordersResult].find(
          (result) => result.status === 'rejected',
        )
        let error = failedResult ? getErrorMessage(failedResult.reason) : ''
        let count = null
        if (profile?.shop?._id) {
          try {
            count = await shopOwnerApi.productCount(profile.shop._id)
          } catch (countError) {
            error = error || getErrorMessage(countError, 'Product count is unavailable.')
          }
        }

        const allOrders = Array.isArray(ordersRes) ? ordersRes : []
        const newCount = allOrders.filter((o) => o.orderStatus === 'placed').length

        if (!alive) return
        setState({
          shop: profile?.shop ?? null,
          owner: profile?.shopOwner ?? null,
          summary: summary?.summary ?? null,
          stats: stats?.statistics ?? null,
          orders: allOrders.slice(0, 5),
          ordersAvailable: ordersResult.status === 'fulfilled',
          newOrdersCount: ordersResult.status === 'fulfilled' ? newCount : null,
          productsCount: count,
          error,
          loading: false,
        })
      } catch {
        if (!alive) return
        setState((c) => ({ ...c, loading: false }))
      }
    }

    fetchDashboard()
    return () => {
      alive = false
    }
  }, [])

  if (state.loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      </div>
    )
  }

  const shop = state.shop || {}
  const summary = state.summary || {}
  const salesTotal = Number(summary.totalSales ?? state.stats?.totalSales)
  const hasSalesTotal = Number.isFinite(salesTotal)
  const salesGrowth = Number(summary.salesGrowthPercent ?? state.stats?.salesGrowthPercent)
  const hasSalesGrowth = Number.isFinite(salesGrowth)
  const newOrdersCount = state.newOrdersCount

  return (
    <div className="space-y-4 p-4 pb-12 text-ink">
      {/* Top Header matching Storyboard Screen 4 */}
      <header className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-gradient-to-r from-[#FFF7ED] via-[#FFEDD5] to-[#FFF7ED] p-4 text-ink shadow-lg">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] grid place-items-center text-[#F97316] font-bold">
            <Store className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-black tracking-tight text-ink">
              {shop.shopName || shop.name || 'Shop overview'}
            </h1>
            <div className="mt-0.5 flex items-center gap-1.5">
              {shop.address && <span className="truncate text-[11px] text-subtext">{shop.address}</span>}
            </div>
          </div>
        </div>

      </header>

      {state.error && (
        <p role="status" className="rounded-xl border border-warn/20 bg-warn-50 p-3 text-xs text-warn">
          Some dashboard information is unavailable: {state.error}
        </p>
      )}

      {/* Today's Sales Card matching Storyboard Screen 4 */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card">
        <div className="flex items-center justify-between text-xs font-semibold text-[#6B7280]">
          <span>Sales summary</span>
          {hasSalesGrowth && (
            <span className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs font-bold ${salesGrowth >= 0 ? 'border-ok/20 bg-ok-50 text-ok' : 'border-danger/20 bg-danger-50 text-danger'}`}>
              <TrendingUp className="h-3 w-3" /> {salesGrowth > 0 ? '+' : ''}{salesGrowth}%
            </span>
          )}
        </div>
        <p className="mt-1 text-2xl font-black text-ink">
          {hasSalesTotal ? formatCurrency(salesTotal) : '—'}
        </p>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B7280]">New Orders</span>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFF7ED] border border-[#E5E7EB] text-[#F97316]">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-ink">{newOrdersCount ?? '—'}</p>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B7280]">Total Products</span>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFF7ED] border border-[#E5E7EB] text-[#EA580C]">
              <Package2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-ink">{state.productsCount ?? '—'}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          to={ROUTES.ownerOrders}
          className="flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-center shadow-card hover:border-[#F97316]/60 transition active:scale-95"
        >
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#E5E7EB] mb-1.5">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-bold text-ink">Orders</span>
        </Link>

        <Link
          to={ROUTES.ownerProducts}
          className="flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-center shadow-card hover:border-[#F97316]/60 transition active:scale-95"
        >
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF7ED] text-[#EA580C] border border-[#E5E7EB] mb-1.5">
            <Package2 className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-bold text-ink">Products</span>
        </Link>

        <Link
          to={ROUTES.ownerSales}
          className="flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-center shadow-card hover:border-[#F97316]/60 transition active:scale-95"
        >
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#E5E7EB] mb-1.5">
            <BarChart3 className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-bold text-ink">Analytics</span>
        </Link>

        <Link
          to={ROUTES.ownerProfile}
          className="flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-center shadow-card hover:border-[#F97316]/60 transition active:scale-95"
        >
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF7ED] text-[#6B7280] border border-[#E5E7EB] mb-1.5">
            <User className="h-5 w-5" />
          </div>
          <span className="text-[11px] font-bold text-ink">Profile & payments</span>
        </Link>
      </div>

      {/* Recent Orders List matching Storyboard Screen 4 */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-4 shadow-card space-y-3">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
          <h2 className="text-sm font-bold text-ink">Recent Orders</h2>
          <Link
            to={ROUTES.ownerOrders}
            className="text-xs font-bold text-[#F97316] hover:underline flex items-center gap-0.5"
          >
            See All <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {state.orders.length > 0 ? (
          <div className="divide-y divide-[#E5E7EB]">
            {state.orders.map((o) => (
              <div key={o._id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">#{String(o._id || o.id || 'Order').slice(-8).toUpperCase()}</span>
                    <OrderStatusBadge status={o.orderStatus} />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                    {o.customer?.name || 'Customer'} · {o.items?.length ?? '—'} items
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-ink">{formatCurrency(o.totalAmount)}</p>
                  <p className="text-[10px] text-[#6B7280]">{formatDateTime(o.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : !state.ordersAvailable ? (
          <p className="py-4 text-center text-xs text-subtext">Orders are unavailable right now.</p>
        ) : (
          <p className="text-center py-4 text-xs text-[#6B7280]">
            No orders received yet. Active customer orders will appear here.
          </p>
        )}
      </section>
    </div>
  )
}
