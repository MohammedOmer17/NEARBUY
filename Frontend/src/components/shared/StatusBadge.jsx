import { STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../../utils/orderMeta'

const TONES = {
  ok: 'border border-ok/20 bg-ok-50 text-ok',
  warn: 'border border-warn/20 bg-warn-50 text-warn',
  danger: 'border border-danger/20 bg-danger-50 text-danger',
  brand: 'border border-brand-100 bg-brand-50 text-brand-700',
}

export function OrderStatusBadge({ status }) {
  const tone = status === 'completed' || status === 'delivered' ? 'ok' : status === 'cancelled' ? 'danger' : 'brand'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${TONES[tone]}`}>{STATUS_LABEL[status] || status}</span>
}

export function PaymentStatusBadge({ status }) {
  const tone = status === 'paid' ? 'ok' : 'warn'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${TONES[tone]}`}>{PAYMENT_STATUS_LABEL[status] || status}</span>
}
