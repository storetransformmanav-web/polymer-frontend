import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { CollectionActivityPanel } from './CollectionActivityPanel.tsx'

const line = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  source: 'crm',
  action: 'reorder',
  field: 'position',
  field_label: 'Product position',
  field_group: 'products',
  old_value: 15,
  new_value: 4,
  variant: 'Anchor Miler Film',
  changed_by: 'Kairav',
  created_at: '2026-12-28T10:48:12Z',
  can_revise: true,
  revise_note: null,
  ...extra,
})

const page = (items: ReturnType<typeof line>[]) => ({
  items,
  page: 1,
  page_size: 50,
  total: items.length,
  total_pages: 1,
  has_next: false,
})

afterEach(() => vi.restoreAllMocks())

describe('CollectionActivityPanel', () => {
  it('shows the product beside the numbers and the reason when a line cannot be revised', async () => {
    vi.spyOn(api.collections, 'activity').mockResolvedValue(
      page([
        line(1),
        line(2, { can_revise: false, revise_note: 'Already put back on 28 Dec 2026' }),
      ]),
    )
    renderWithProviders(<CollectionActivityPanel collectionId="c1" canManage />)
    expect(await screen.findAllByText('Anchor Miler Film')).not.toHaveLength(0)
    const buttons = await screen.findAllByRole('button', { name: /^Revise/ })
    expect(buttons[0]).toBeEnabled()
    expect(buttons[1]).toBeDisabled()
    expect(screen.getByText('Already put back on 28 Dec 2026')).toBeInTheDocument()
  })

  it('asks first, then sends the line id and shows the message and what was skipped', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.collections, 'activity').mockResolvedValue(page([line(21324)]))
    const revise = vi.spyOn(api.collections, 'reviseActivity').mockResolvedValue({
      revised: 0,
      skipped: [{ id: '5', reason: 'Product is no longer in the collection' }],
      pushId: '',
      message: 'Put back in Shopify.',
    })
    renderWithProviders(<CollectionActivityPanel collectionId="c1" canManage />)

    await user.click(await screen.findByRole('button', { name: /^Revise/ }))
    expect(revise).not.toHaveBeenCalled()
    expect(screen.getByText('Put this change back in Shopify?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Yes, put it back' }))

    expect(revise).toHaveBeenCalledWith('c1', [21324], undefined)
    expect(await screen.findByText('Put back in Shopify.')).toBeInTheDocument()
    expect(screen.getByText(/Product is no longer in the collection/)).toBeInTheDocument()
  })

  it('keeps the question open with the backend message when it refuses', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.collections, 'activity').mockResolvedValue(page([line(7)]))
    vi.spyOn(api.collections, 'reviseActivity').mockRejectedValue(
      new ApiError('Shopify is still applying the last move.', { status: 409 }),
    )
    renderWithProviders(<CollectionActivityPanel collectionId="c1" canManage />)
    await user.click(await screen.findByRole('button', { name: /^Revise/ }))
    await user.click(screen.getByRole('button', { name: 'Yes, put it back' }))
    expect(
      await screen.findByText('Shopify is still applying the last move.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Put this change back in Shopify?')).toBeInTheDocument()
  })

  it('has no Revise button for someone who may not change products', async () => {
    vi.spyOn(api.collections, 'activity').mockResolvedValue(page([line(1)]))
    renderWithProviders(<CollectionActivityPanel collectionId="c1" />)
    await screen.findAllByText('Anchor Miler Film')
    expect(screen.queryByRole('button', { name: /^Revise/ })).not.toBeInTheDocument()
  })
})
