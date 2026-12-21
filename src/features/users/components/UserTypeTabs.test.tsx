import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_USER_FILTERS, toUserParams } from '../hooks/useUsers.ts'
import { UserTypeTabs } from './UserTypeTabs.tsx'

describe('the user type tabs', () => {
  it('offers Polymer and Test users with their counts, and picks a type', async () => {
    const onSelect = vi.fn()
    render(
      <UserTypeTabs
        totals={{ live_users: 12, test_users: 3 }}
        selected="live"
        onSelect={onSelect}
      />,
    )
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    expect(screen.getByRole('tab', { name: 'Polymer users (12)' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await userEvent.click(screen.getByRole('tab', { name: 'Test users (3)' }))
    expect(onSelect).toHaveBeenCalledWith('test')
  })

  it('is hidden while the backend sends no counts', () => {
    render(
      <UserTypeTabs
        totals={{ live_users: null, test_users: null }}
        selected="live"
        onSelect={vi.fn()}
      />,
    )
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  })

  it('asks for Polymer users to begin with', () => {
    expect(toUserParams(DEFAULT_USER_FILTERS)).toMatchObject({ user_type: 'live' })
  })
})
