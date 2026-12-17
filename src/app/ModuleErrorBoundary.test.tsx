import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSecurityEvents } from '../lib/securityMonitor.ts'
import { ModuleErrorBoundary } from './ModuleErrorBoundary.tsx'

let broken = true

function Page() {
  if (broken) throw new TypeError('secret 1234')
  return <p>Working page</p>
}

const view = (path: string) => (
  <>
    <nav>Sidebar</nav>
    <ModuleErrorBoundary resetKey={path}>
      <Page />
    </ModuleErrorBoundary>
  </>
)

afterEach(() => {
  broken = true
  vi.restoreAllMocks()
})

describe('ModuleErrorBoundary', () => {
  it('keeps a crash inside the section and recovers on another page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(view('/activity'))
    expect(screen.getByText('This section stopped working')).toBeInTheDocument()
    expect(screen.getByText('Sidebar')).toBeInTheDocument()
    expect(screen.queryByText(/secret/)).not.toBeInTheDocument()
    expect(getSecurityEvents()).toMatchObject([
      { type: 'render_error', errorName: 'TypeError' },
    ])
    broken = false
    rerender(view('/orders'))
    expect(screen.getByText('Working page')).toBeInTheDocument()
  })

  it('tries again when asked', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(view('/activity'))
    broken = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('Working page')).toBeInTheDocument()
  })
})
