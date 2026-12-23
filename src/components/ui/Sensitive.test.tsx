import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { privacyModeSet } from '../../app/store/uiSlice.ts'
import { renderWithProviders } from '../../test/renderWithProviders.tsx'
import { Sensitive } from './Sensitive.tsx'

function hideTab() {
  Object.defineProperty(document, 'visibilityState', {
    value: 'hidden',
    configurable: true,
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('Sensitive', () => {
  it('draws the value as it is while privacy mode is off', () => {
    renderWithProviders(<Sensitive label="NI number">QQ123456C</Sensitive>)
    expect(screen.getByText('QQ123456C')).toBeInTheDocument()
  })

  it('masks it again when the tab is hidden', async () => {
    const user = userEvent.setup()
    const view = renderWithProviders(<Sensitive label="NI number">QQ123456C</Sensitive>)
    act(() => {
      view.store.dispatch(privacyModeSet(true))
    })
    expect(screen.queryByText('QQ123456C')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show NI number' }))
    expect(screen.getByText('QQ123456C')).toBeInTheDocument()

    act(() => hideTab())

    expect(screen.queryByText('QQ123456C')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show NI number' })).toBeInTheDocument()
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    })
  })
})
