import { Check, XCircle } from 'lucide-react'
import { timelineFor } from '../../utils/orderMeta'

export default function OrderTimeline({ order }) {
  if (!order) return null
  if (order.status === 'cancelled') {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-danger/15 border border-danger/30 p-4 text-danger">
        <XCircle className="h-6 w-6" /><p className="font-semibold text-sm">This order was cancelled</p>
      </div>
    )
  }
  const { steps, current } = timelineFor(order)
  return (
    <ol className="space-y-0">
      {steps.map((s, i) => {
        const done = i < current || (current === steps.length - 1 && i === current)
        const active = i === current && !done
        return (
          <li key={s.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${
                done
                  ? 'border-[#16A34A] bg-[#16A34A] text-ink shadow-sm shadow-[#16A34A]/30'
                  : active
                    ? 'border-[#F97316] bg-[#FFFFFF] shadow-sm shadow-brand-500/20'
                    : 'border-[#E5E7EB] bg-[#FFFFFF]'
              }`}>
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : active ? <span className="h-2 w-2 rounded-full bg-[#F97316]" /> : null}
              </span>
              {i < steps.length - 1 && (
                <span
                  className={`my-0.5 w-0.5 flex-1 ${i < current ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'}`}
                  style={{ minHeight: 22 }}
                />
              )}
            </div>
            <p className={`pb-4 text-xs sm:text-sm ${active ? 'font-bold text-[#F97316]' : done ? 'font-semibold text-ink' : 'text-[#6B7280]'}`}>
              {s.label}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
