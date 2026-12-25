import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders.tsx'
import { notificationAdded } from '../store/notificationsSlice.ts'
import { NotificationBell } from './NotificationBell.tsx'

describe('NotificationBell', () => {
  it('shows what was reported, marks it read and clears it', async () => {
    const user = userEvent.setup()
    const { store } = renderWithProviders(<NotificationBell />)

    await user.click(screen.getByRole('button', { name: 'Notifications' }))
    expect(screen.getByText(/No notifications yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear all' })).toBeDisabled()

    act(() => {
      store.dispatch(
        notificationAdded({
          key: 'a',
          tone: 'success',
          title: 'Orders sync finished',
          detail: '38 orders saved.',
        }),
      )
      store.dispatch(
        notificationAdded({ key: 'b', tone: 'danger', title: 'Product import failed' }),
      )
      // The same result drawn again is still one notification.
      store.dispatch(
        notificationAdded({ key: 'b', tone: 'danger', title: 'Product import failed' }),
      )
    })
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText(/38 orders saved\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /2 unread/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mark all read' }))
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)

    fireEvent.keyDown(screen.getByRole('region', { name: 'Notifications' }), {
      key: 'Escape',
    })
    expect(screen.queryByRole('region', { name: 'Notifications' })).not.toBeInTheDocument()
  })
})
