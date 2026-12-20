import { Loader2 } from 'lucide-react'

const variants = {
  primary: 'bg-brand-gradient text-ink shadow-float hover:brightness-105',
  brand: 'bg-brand-gradient text-ink shadow-float hover:brightness-105',
  soft: 'border border-brand-100 bg-brand-50 text-brand-700 hover:bg-brand-100',
  outline: 'border border-line bg-white text-ink hover:border-brand-200 hover:bg-brand-50',
  danger: 'border border-danger/20 bg-danger-50 text-danger hover:bg-danger/10',
  ghost: 'text-subtext hover:bg-gray-100 hover:text-ink',
}
const sizes = { md: 'min-h-12 px-6 py-2 text-[15px]', sm: 'min-h-10 px-4 py-1.5 text-sm', icon: 'h-10 w-10' }

export default function Button({ variant = 'primary', size = 'md', loading = false, full = false, className = '', children, disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-w-0 shrink-0 items-center justify-center gap-2 rounded-control text-center font-bold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
