import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock, Mail, ArrowRight, ShieldCheck, ArrowRightLeft } from 'lucide-react'
import { useCaptainAuth } from '../../context/CaptainAuthContext'
import { ROUTES } from '../../config/routes'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import BrandLogo from '../../components/shared/BrandLogo'

export default function CaptainLoginPage() {
  const navigate = useNavigate()
  const { login } = useCaptainAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await login(email.trim(), password)
      navigate(ROUTES.captainHome)
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Captain login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FFF7ED] text-ink">
      {/* Brand Header */}
      <div className="bg-gradient-to-br from-[#FFFFFF] via-[#FFFFFF] to-[#FFF7ED] border-b border-[#E5E7EB] px-6 pt-12 pb-10 text-ink">
        <div className="mx-auto max-w-sm text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#F97316]/15 border border-[#F97316]/30 px-3 py-1 text-xs font-semibold text-[#FB923C] backdrop-blur">
            <BrandLogo className="h-5 w-5 object-contain" /> NearBuy Captain Partner
          </div>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-ink">
            Delivering local, together.
          </h1>
          <p className="mt-2 text-xs text-[#6B7280]">
            Be a delivery partner and earn on your own schedule.
          </p>
        </div>
      </div>

      {/* Login Card */}
      <div className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-sm rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-card">
          <h2 className="text-xl font-black text-ink mb-1">Captain Login</h2>
          <p className="text-xs text-[#6B7280] mb-5">Enter your details to continue.</p>

          {error && (
            <div className="mb-4 rounded-2xl bg-rose-950/60 border border-rose-800/80 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="captain@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              leftIcon={<Mail className="h-4 w-4 text-[#6B7280]" />}
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              leftIcon={<Lock className="h-4 w-4 text-[#6B7280]" />}
            />

            <div className="flex justify-end">
              <span className="text-xs text-[#F97316] hover:text-[#FB923C] cursor-pointer">
                Forgot password?
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              full
              disabled={loading}
              className="mt-2 bg-gradient-to-r from-[#F97316] to-[#EA580C] py-3.5 font-bold shadow-md"
            >
              {loading ? 'Signing in…' : 'Login'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Quick Registration Link */}
          <div className="mt-6 text-center text-xs text-[#6B7280]">
            New to NearBuy?{' '}
            <Link
              to={ROUTES.captainRegister}
              className="font-bold text-[#F97316] hover:text-[#FB923C] underline"
            >
              Create account
            </Link>
          </div>

          {/* Role Switching */}
          <div className="mt-6 border-t border-[#E5E7EB]/60 pt-4 space-y-2">
            <Link
              to={ROUTES.login}
              className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-semibold text-[#6B7280] hover:text-ink hover:bg-[#FFF7ED] transition-colors"
            >
              <span>Continue as Customer</span>
              <span className="text-[#F97316]">&gt;</span>
            </Link>
            <Link
              to={ROUTES.ownerLogin}
              className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-semibold text-[#6B7280] hover:text-ink hover:bg-[#FFF7ED] transition-colors"
            >
              <span>Continue as Shop Owner</span>
              <span className="text-[#F97316]">&gt;</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
