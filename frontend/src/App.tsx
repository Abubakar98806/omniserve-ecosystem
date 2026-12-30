import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { ImpersonationBar } from './components/ImpersonationBar'
import { RequireRole } from './components/RequireRole'
import { ScrollManager } from './components/ScrollManager'
import { Spinner } from './components/ui/Spinner'
import { LandingPage } from './features/marketing/LandingPage'

const LoginPage = lazy(() => import('./features/auth/LoginPage'))
const RegisterPage = lazy(() => import('./features/auth/RegisterPage'))
const ResetPasswordPage = lazy(() => import('./features/auth/ResetPasswordPage'))
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'))
const KdsPage = lazy(() => import('./features/kds/KdsPage'))
const RiderPage = lazy(() => import('./features/rider/RiderPage'))
const StorefrontPage = lazy(() => import('./features/storefront/StorefrontPage'))
const OrderStatusPage = lazy(() => import('./features/storefront/OrderStatusPage'))

function PageFallback() {
  return (
    <div className="grid min-h-app place-items-center">
      <Spinner className="text-slate-400" label="Loading" />
    </div>
  )
}

export default function App() {
  return (
    <>
      <ImpersonationBar />
      <ScrollManager />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/dashboard"
            element={
              <RequireRole screen="/dashboard">
                <DashboardPage />
              </RequireRole>
            }
          />
          <Route
            path="/kds"
            element={
              <RequireRole screen="/kds">
                <KdsPage />
              </RequireRole>
            }
          />
          <Route
            path="/rider"
            element={
              <RequireRole screen="/rider">
                <RiderPage />
              </RequireRole>
            }
          />
          <Route path="/store/:slug" element={<StorefrontPage />} />
          <Route path="/store/:slug/order/:token" element={<OrderStatusPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
