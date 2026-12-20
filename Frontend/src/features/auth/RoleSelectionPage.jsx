import { Link } from 'react-router-dom'
import { Bike, ShoppingBag, Store, ArrowRight } from 'lucide-react'
import { ROUTES } from '../../config/routes'

const roles = [
  {
    label: 'Customer',
    description: 'Discover products from nearby shops and place an order.',
    icon: ShoppingBag,
    login: ROUTES.login,
    register: ROUTES.register,
  },
  {
    label: 'Shop owner',
    description: 'Manage your catalogue, inventory and incoming orders.',
    icon: Store,
    login: ROUTES.ownerLogin,
    register: ROUTES.ownerRegister,
  },
  {
    label: 'Delivery captain',
    description: 'Manage your availability and assigned deliveries.',
    icon: Bike,
    login: ROUTES.captainLogin,
    register: ROUTES.captainRegister,
  },
]

export default function RoleSelectionPage() {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-9 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-float">
            <ShoppingBag className="h-7 w-7" aria-hidden />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink">Welcome to NearBuy</h1>
          <p className="mt-2 text-sm text-subtext">Choose how you’d like to continue.</p>
        </header>

        <div className="grid gap-4 md:grid-cols-3">
          {roles.map(({ label, description, icon: Icon, login, register }) => (
            <section key={label} className="flex flex-col rounded-card border border-line bg-white p-5 shadow-card">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink">{label}</h2>
              <p className="mt-1 min-h-12 text-sm leading-6 text-subtext">{description}</p>
              <Link
                to={login}
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-brand-gradient px-4 py-2 text-sm font-bold text-ink shadow-float transition hover:brightness-105"
              >
                Continue <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link to={register} className="mt-3 text-center text-sm font-semibold text-brand-700 hover:text-brand-900">
                Create an account
              </Link>
            </section>
          ))}
        </div>

        <p className="mt-8 text-center text-xs text-subtext">One account type per sign-in.</p>
      </div>
    </main>
  )
}
