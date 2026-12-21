import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '../../../app/store/store.ts'
import { sessionSwitched } from '../../../app/store/authSlice.ts'
import type { UserItem } from '../../../lib/api/endpoints.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { UsersList } from './UsersList.tsx'

const person = (id: string, extra: Partial<UserItem>) =>
  ({
    id,
    email: `${id}@example.com`,
    first_name: id,
    full_name: id,
    role: 'office',
    is_active: true,
    shop_keys: [],
    ...extra,
  }) as UserItem

const list = (onSwitch: (user: UserItem) => void) => (
  <UsersList
    items={[
      person('can', { can_switch: true }),
      person('cannot', { can_switch: false, switch_note: 'Not this one.' }),
    ]}
    isPending={false}
    error={null}
    hasFilters={false}
    isStale={false}
    shopNames={{}}
    onOpen={vi.fn()}
    onDelete={vi.fn()}
    onSwitch={onSwitch}
    roles={[]}
    canEdit={false}
    onAsk={vi.fn()}
    onRetry={vi.fn()}
    onClearFilters={vi.fn()}
  />
)

const signedIn = (role: string) => {
  const store = createAppStore()
  store.dispatch(sessionSwitched({ user: { id: 'me', role, permissions: {} } } as never))
  return store
}

describe('Switch user in the users list', () => {
  it('lets an admin switch only where the backend allows it', async () => {
    const onSwitch = vi.fn()
    renderWithProviders(list(onSwitch), { store: signedIn('admin') })
    const user = userEvent.setup()

    const off = screen.getByRole('button', { name: 'Switch to cannot' })
    expect(off).toHaveAttribute('aria-disabled', 'true')
    expect(off).toHaveAttribute('title', 'Not this one.')
    await user.click(off)
    expect(onSwitch).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Switch to can' }))
    expect(onSwitch).toHaveBeenCalledWith(expect.objectContaining({ id: 'can' }))
  })

  it('shows no switch button to anyone else', () => {
    renderWithProviders(list(vi.fn()), { store: signedIn('hr') })
    expect(screen.queryByRole('button', { name: /Switch to/ })).not.toBeInTheDocument()
  })
})
