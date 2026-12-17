import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { recordSecurityEvent } from '../../lib/securityMonitor.ts'
import { ErrorFallback } from '../ErrorFallback.tsx'
import { NotFoundPage } from './NotFoundPage.tsx'

/**
 * `errorElement` for the route table. A genuine 404 shows "Page not found";
 * anything else (a page crashed while rendering) shows the generic fallback
 * instead of wrongly claiming the page doesn't exist.
 */
export function RouteErrorPage() {
  const error = useRouteError()
  const missing = isRouteErrorResponse(error) && error.status === 404

  useEffect(() => {
    if (!missing) {
      recordSecurityEvent('render_error', {
        errorName: error instanceof Error ? error.name : 'Unknown',
      })
    }
  }, [missing, error])

  if (missing) return <NotFoundPage />
  return <ErrorFallback error={error} />
}
