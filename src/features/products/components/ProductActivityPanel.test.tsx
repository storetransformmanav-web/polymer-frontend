import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { readProductRevise } from '../../../lib/api/productRevise.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { ProductActivityPanel } from './ProductActivityPanel.tsx'

const line = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  source: 'crm',
  action: 'update',
  field: 'title',
  field_label: 'Title',
  field_group: 'title',
  old_value: 'Old name',
  new_value: 'New name',
  changed_by: 'Kairav',
  created_at: '2026-12-22T10:05:00Z',
  can_revise: true,
  revise_note: null,
  push_id: 'push-1',
  ...extra,
})

const page = (items: ReturnType<typeof line>[]) => ({
  items,
  page: 1,
  page_size: 50,
  total: items.length,
  total_pages: 1,
})

afterEach(() => vi.restoreAllMocks())

describe('readProductRevise', () => {
  it('reads the documented answer', () => {
    expect(
      readProductRevise({
        revised: [{ id: 1 }, { id: 2 }],
        skipped: [{ activity_id: 3, reason: 'Already put back' }],
        push_id: 'p9',
        message: 'Revised 2 changes.',
      }),
    ).toEqual({
      revised: 2,
      skipped: [{ id: '3', reason: 'Already put back' }],
      pushId: 'p9',
      message: 'Revised 2 changes.',
    })
  })
})

describe('ProductActivityPanel revise', () => {
  it('shows Revise only on CRM lines and sends it only after the question', async () => {
    vi.spyOn(api.products, 'activity').mockResolvedValue(
      page([
        line(1201),
        line(1202, { source: 'shopify' }),
        line(1203, {
          can_revise: false,
          revise_note: 'Already put back on 20 Dec 2026',
          push_id: 'push-2',
        }),
      ]) as never,
    )
    const revise = vi.spyOn(api.products, 'reviseActivity').mockResolvedValue({
      revised: 1,
      skipped: [],
      pushId: 'push-3',
      message: 'Revised 1 change.',
    })
    renderWithProviders(<ProductActivityPanel productId="p1" shop="uk" canManage />)

    const buttons = await screen.findAllByRole('button', { name: /^Revise Title/ })
    // Two CRM lines: the Shopify one has no button.
    expect(buttons).toHaveLength(2)
    expect(buttons[1]).toBeDisabled()
    expect(buttons[1]).toHaveAttribute('title', 'Already put back on 20 Dec 2026')

    await userEvent.click(buttons[0]!)
    expect(revise).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Yes, revise' }))
    expect(revise).toHaveBeenCalledWith('p1', [1201], 'uk')
    expect(await screen.findByText('Revised 1 change.')).toBeInTheDocument()
  })

  it('offers Revise all for lines saved together and shows a refusal inside the question', async () => {
    vi.spyOn(api.products, 'activity').mockResolvedValue(
      page([line(1201), line(1202, { field: 'status', field_label: 'Status' })]) as never,
    )
    const revise = vi
      .spyOn(api.products, 'reviseActivity')
      .mockRejectedValue(new ApiError('Nothing could be revised', { status: 409 }))
    renderWithProviders(<ProductActivityPanel productId="p1" shop="uk" canManage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Revise all (2)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, revise' }))
    expect(revise).toHaveBeenCalledWith('p1', [1201, 1202], 'uk')
    expect(await screen.findByText('Nothing could be revised')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yes, revise' })).toBeInTheDocument()
  })

  it('shows no Revise button to someone who may not change products', async () => {
    vi.spyOn(api.products, 'activity').mockResolvedValue(page([line(1201)]) as never)
    renderWithProviders(<ProductActivityPanel productId="p1" shop="uk" />)
    await screen.findByText('New name')
    expect(screen.queryByRole('button', { name: /^Revise/ })).toBeNull()
  })
})
