import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CalledDateFilter } from './CalledDateFilter.tsx'

function Harness({
  onChange,
}: {
  onChange: (range: { from: string; to: string }) => void
}) {
  const [range, setRange] = useState({ from: '', to: '' })
  return (
    <CalledDateFilter
      from={range.from}
      to={range.to}
      onChange={(next) => {
        setRange(next)
        onChange(next)
      }}
    />
  )
}

describe('CalledDateFilter', () => {
  it('lists the quick choices in an overlay and applies one at once', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Called date: All Time/ }))
    const options = screen.getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual([
      'All Time',
      'Today',
      'Yesterday',
      'Last 7 Days',
      'Last 30 Days',
      'This Month',
      'Last Month',
      'Custom Range',
    ])

    await user.click(screen.getByRole('option', { name: 'This Month' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0].from).toMatch(/^\d{4}-\d{2}-01$/)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Called date: This Month/ }),
    ).toBeInTheDocument()
  })

  it('applies a custom range only on Apply, and refuses a first day after the last', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Called date/ }))
    await user.click(screen.getByRole('option', { name: 'Custom Range' }))
    const from = screen.getByLabelText('From date')
    const to = screen.getByLabelText('To date')

    await user.type(from, '2026-12-20')
    await user.type(to, '2026-12-10')
    expect(screen.getByRole('alert')).toHaveTextContent(/can't be after/)
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
    expect(onChange).not.toHaveBeenCalled()

    await user.clear(to)
    await user.type(to, '2026-12-24')
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onChange).toHaveBeenCalledWith({ from: '2026-12-20', to: '2026-12-24' })
    expect(
      screen.getByRole('button', { name: /20 Dec 2026 – 24 Dec 2026/ }),
    ).toBeInTheDocument()
  })

  it('closes on Escape and on Cancel without changing the range', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /Called date/ }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Called date/ }))
    await user.click(screen.getByRole('option', { name: 'Custom Range' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })
})
