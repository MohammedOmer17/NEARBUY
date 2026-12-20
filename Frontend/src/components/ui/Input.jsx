import { forwardRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

const Input = forwardRef(function Input({ label, icon: Icon, leftIcon, rightIcon, error, type = 'text', ...rest }, ref) {
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'
  return (
    <div>
      <label className="block">
        {label && <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>}
        <span className={`flex h-12 items-center gap-3 rounded-control border bg-white px-3.5 transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 ${error ? 'border-danger' : 'border-line'}`}>
          {leftIcon ? leftIcon : Icon && <Icon className="h-5 w-5 shrink-0 text-mute" aria-hidden />}
          <input
            ref={ref}
            type={isPassword && show ? 'text' : type}
            aria-invalid={!!error}
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-mute"
            {...rest}
          />
          {rightIcon && rightIcon}
          {isPassword && (
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="text-mute transition hover:text-ink">
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          )}
        </span>
      </label>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  )
})

export default Input
