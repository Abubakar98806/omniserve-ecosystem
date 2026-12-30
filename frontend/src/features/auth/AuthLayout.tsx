import { AlertCircle, Bike, ChefHat, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '../../components/Wordmark'

const PHOTO = 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1600&q=80'

const SERVICE = [
  { icon: ChefHat, order: 'BL-7K2M', detail: 'Pickup · 3 items', stage: 'Preparing', time: '06:12' },
  { icon: Timer, order: 'BL-4HTC', detail: 'Dine-in · Table 8', stage: 'Ready', time: '01:35' },
  { icon: Bike, order: 'BL-Q9XD', detail: 'Delivery · 2 items', stage: 'On the road', time: '08:47' },
]

/** Split screen for sign-in, onboarding and password recovery. */
export function AuthLayout({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-app bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="flex self-start rounded-lg" aria-label="OmniServe home">
          <Wordmark />
        </Link>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
        <footer className="flex items-center justify-between text-xs text-slate-500">
          <span>© {new Date().getFullYear()} OmniServe</span>
          {footer}
        </footer>
      </div>
      <Showcase />
    </div>
  )
}

function Showcase() {
  return (
    <aside className="relative hidden overflow-hidden bg-night lg:block">
      <img src={PHOTO} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-linear-to-t from-night via-night/55 to-night/10" aria-hidden />
      <div className="relative flex h-full min-h-app flex-col justify-end gap-8 p-10 text-white xl:p-14">
        <figure className="w-full max-w-md rounded-2xl border border-white/15 bg-night/75 p-5 backdrop-blur-xl">
          <figcaption className="flex items-baseline justify-between text-sm">
            <span className="font-semibold">Friday dinner service</span>
            <span className="text-xs text-white/60">Example</span>
          </figcaption>
          <dl className="mt-4 grid grid-cols-3 gap-4 border-b border-white/10 pb-4">
            {[
              ['Revenue', '$4,286'],
              ['Orders', '138'],
              ['Avg prep', '9.4 min'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-white/60">{label}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-2">
            {SERVICE.map(({ icon: Icon, order, detail, stage, time }) => (
              <li key={order} className="flex items-center gap-3 py-2 text-sm">
                <Icon className="size-4 shrink-0 text-white/60" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold tabular-nums">#{order}</span>
                  <span className="block text-xs text-white/60">{detail}</span>
                </span>
                <span className="text-xs text-white/80">{stage}</span>
                <span className="w-12 text-right font-semibold tabular-nums">{time}</span>
              </li>
            ))}
          </ul>
        </figure>
        <p className="font-display max-w-lg text-3xl leading-tight font-semibold tracking-tight text-balance">Every order, from the first tap to the last table.</p>
      </div>
    </aside>
  )
}

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200/80 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}
