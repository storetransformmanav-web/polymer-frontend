import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TimeField } from './TimeField.tsx'

describe('TimeField', () => {
  it('gives a 24-hour value once the hour and AM / PM are chosen', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<TimeField label="Start" value="" onChange={change} />)

    await user.selectOptions(screen.getByLabelText('Start hour'), '5')
    expect(change).toHaveBeenLastCalledWith('')
    await user.selectOptions(screen.getByLabelText('Start AM or PM'), 'PM')
    expect(change).toHaveBeenLastCalledWith('17:00')
    await user.selectOptions(screen.getByLabelText('Start minute'), '35')
    expect(change).toHaveBeenLastCalledWith('17:35')
  })

  it('reads 12 AM as midnight and 12 PM as noon', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<TimeField label="End" value="" onChange={change} />)

    await user.selectOptions(screen.getByLabelText('End hour'), '12')
    await user.selectOptions(screen.getByLabelText('End AM or PM'), 'AM')
    expect(change).toHaveBeenLastCalledWith('00:00')
    await user.selectOptions(screen.getByLabelText('End AM or PM'), 'PM')
    expect(change).toHaveBeenLastCalledWith('12:00')
  })
})
