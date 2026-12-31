import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { ActivityItem } from '../../../lib/api/endpoints.ts'
import { ActivityDetailsPanel } from './ActivityDetailsPanel.tsx'

const ITEM = {
  id: 1,
  entity_type: 'product',
  changes: { media_add: { from: null, to: ['https://cdn.example.com/a.png'] } },
} as unknown as ActivityItem

describe('ActivityDetailsPanel pictures', () => {
  it('shows a changed picture small and opens it larger in a dialog', async () => {
    const user = userEvent.setup()
    render(<ActivityDetailsPanel item={ITEM} id="d1" />)
    expect(screen.getByText('Added (1)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'View added picture 1' }))
    const dialog = screen.getByRole('dialog', { name: 'Added picture' })
    expect(dialog.querySelector('img')).toHaveAttribute(
      'src',
      'https://cdn.example.com/a.png',
    )
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('has no Images block when nothing picture-like changed', () => {
    render(<ActivityDetailsPanel item={{ id: 2 } as unknown as ActivityItem} id="d2" />)
    expect(screen.queryByText('Images')).not.toBeInTheDocument()
  })
})

describe('ImageStrip', () => {
  it('shows three small pictures, then +N that opens a dropdown with all of them', async () => {
    const { ImageStrip } = await import('./ChangedImages.tsx')
    const user = userEvent.setup()
    const urls = [1, 2, 3, 4, 5].map((n) => `https://cdn.example.com/${n}.png`)
    render(<ImageStrip label="Added" urls={urls} tone="text-success" />)
    expect(
      screen.getAllByRole('button', { name: /^View added picture \d$/ }),
    ).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Show all 5 added pictures' }))
    const menu = screen.getByRole('dialog', { name: 'All added pictures' })
    expect(menu.querySelectorAll('img')).toHaveLength(5)
    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('dialog', { name: 'All added pictures' }),
    ).not.toBeInTheDocument()
  })
})
