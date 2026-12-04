import { Navigate, useLocation } from 'react-router-dom'
import { Logo } from '../../../components/ui/Logo.tsx'
import { useAuth } from '../../../hooks/useAuth.ts'
import { LoginForm } from '../components/LoginForm.tsx'
import { safeReturnPath } from '../utils/redirect.ts'

export function LoginPage() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  // Signing in (or already having a valid session) goes back to where the
  // user was headed (set by ProtectedRoute) when that is a path in this app, else the dashboard.
  const from = safeReturnPath((location.state as { from?: unknown } | null)?.from)
  if (isAuthenticated) return <Navigate to={from} replace />

  return (
    <div className="bg-bg grid w-full max-w-[420px] grid-cols-1 overflow-hidden rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.12)] md:max-w-[900px] md:grid-cols-2">
      <div className="bg-accent-tint border-border flex flex-col justify-between border-b p-6 md:border-r md:border-b-0 md:p-10">
        <Logo />
        <div className="border-border border-t pt-5">
          <p className="text-accent mb-1.5 text-[0.72rem] font-bold tracking-widest uppercase">
            Customer Relationship Portal
          </p>
          <p className="text-text-muted text-[0.9rem] leading-normal">
            Streamlining orders, products and inventory in one place.
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center p-6 md:p-10">
        <LoginForm />
      </div>
    </div>
  )
}
