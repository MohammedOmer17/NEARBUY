import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Store, Mail, Lock, User, Bike } from 'lucide-react'
import { useOwnerAuth } from '../../context/OwnerAuthContext'
import { ROUTES } from '../../config/routes'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { getErrorMessage } from '../../services/apiClient'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function OwnerLoginPage() {
  const { login } = useOwnerAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showForgotModal, setShowForgotModal] = useState(false)

  const handleChange = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }))

  const onSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!EMAIL_RE.test(form.email.trim())) nextErrors.email = 'Enter a valid email address'
    if (!form.password) nextErrors.password = 'Enter your password'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    setServerError('')
    try {
      const data = await login(form.email.trim(), form.password)
      if (data?.shop?._id) {
        try {
          const cached = JSON.parse(localStorage.getItem('nearbuy_known_shops') || '[]')
          if (!cached.includes(data.shop._id)) {
            cached.push(data.shop._id)
            localStorage.setItem('nearbuy_known_shops', JSON.stringify(cached))
          }
        } catch {
          // ignore
        }
      }
      navigate(ROUTES.ownerDashboard, { replace: true })
    } catch (error) {
      setServerError(getErrorMessage(error, 'Unable to log in as shop owner.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FFF7ED] bg-radial from-[#FFF7ED]/60 via-[#FFFFFF] to-[#FFF7ED] p-4 text-ink">
      <div className="w-full max-w-md flex flex-col">
        {/* Brand Header */}
        <div className="px-6 pb-6 pt-6 text-center text-ink">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#F97316] to-[#EA580C] shadow-lg shadow-brand-500/30">
            <Store className="h-7 w-7 text-ink" />
          </div>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-ink nearbuy-heading font-brand" data-brand="nearbuy">NearBuy</h1>
          <p className="mt-1 text-sm font-bold text-[#FB923C]">Local shopping, made easy.</p>
          <p className="mt-1 text-xs text-[#6B7280]">Manage your shop and grow your business.</p>
        </div>

        {/* Card Body */}
        <main className="rounded-[28px] border border-[#E5E7EB] bg-[#FFFFFF] px-6 py-7 shadow-2xl">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-ink">Shop Owner Login</h2>
            <p className="mt-1 text-xs text-[#6B7280]">Enter your details to continue.</p>
          </div>

          {serverError && (
            <p role="alert" className="mb-4 rounded-xl bg-danger/15 border border-danger/30 p-3 text-xs font-semibold text-danger">
              {serverError}
            </p>
          )}

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Input
              label="Email address"
              icon={Mail}
              type="email"
              autoComplete="email"
              placeholder="owner@example.com"
              value={form.email}
              onChange={handleChange('email')}
              error={errors.email}
            />

            <div>
              <Input
                label="Password"
                icon={Lock}
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                value={form.password}
                onChange={handleChange('password')}
                error={errors.password}
              />
              <div className="mt-1.5 text-right">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs font-semibold text-[#F97316] hover:text-[#FB923C] transition"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <Button
              type="submit"
              full
              loading={submitting}
              className="mt-2 text-sm shadow-md shadow-brand-500/25"
            >
              Login →
            </Button>

            <p className="pt-2 text-center text-xs text-[#6B7280]">
              New to NearBuy?{' '}
              <Link to={ROUTES.ownerRegister} className="font-bold text-[#F97316] hover:underline">
                Create account
              </Link>
            </p>
          </form>

          {/* Switch Portal Section */}
          <div className="mt-7 border-t border-[#E5E7EB] pt-5">
            <p className="text-center text-[10px] font-bold uppercase tracking-[0.16em] text-[#6B7280]">
              Or continue as
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-3">
              <Link
                to={ROUTES.login}
                className="flex items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-xs font-bold text-ink transition hover:border-[#F97316] hover:bg-[#FFF7ED]"
              >
                <User className="h-4 w-4 text-[#F97316]" />
                <span>Customer</span>
              </Link>
              <Link
                to={ROUTES.captainLogin}
                className="flex items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3 text-xs font-bold text-ink transition hover:border-[#F97316] hover:bg-[#FFF7ED]"
              >
                <Bike className="h-4 w-4 text-[#EA580C]" />
                <span>Delivery Partner</span>
              </Link>
            </div>
          </div>
        </main>
      </div>

      <Modal
        open={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        title="Reset Password"
        footer={
          <Button full onClick={() => setShowForgotModal(false)}>
            Close
          </Button>
        }
      >
        <p className="text-xs text-[#6B7280] leading-relaxed">
          Default seed accounts share standard credentials. If you forgot your store credentials,
          please contact support or re-register.
        </p>
      </Modal>
    </div>
  )
}
