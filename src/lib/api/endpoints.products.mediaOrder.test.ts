import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from './client.ts'
import { api } from './endpoints.ts'

describe('PUT /products/{id}/media/order', () => {
  afterEach(() => vi.restoreAllMocks())

  it('sends every image id in order, for the product’s store', async () => {
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({ message: 'Order saved' })

    const answer = await api.products.setMediaOrder('p-1', ['b', 'a'], 'polymer-uk')

    expect(put).toHaveBeenCalledWith(
      '/products/p-1/media/order',
      { attachment_ids: ['b', 'a'] },
      { params: { shop: 'polymer-uk' } },
    )
    expect(answer).toEqual({ write: null, message: 'Order saved' })
  })

  it('reads the usual write result when that is the answer', async () => {
    vi.spyOn(apiClient, 'put').mockResolvedValue({
      result: { product_id: 'p-1', sync_status: 'pending', message: 'Queued' },
    })

    const answer = await api.products.setMediaOrder('p-1', ['a', 'b'])

    expect(answer.write?.sync_status).toBe('pending')
    expect(answer.message).toBe('Queued')
  })

  it('does not fail a saved order over an answer it does not know', async () => {
    vi.spyOn(apiClient, 'put').mockResolvedValue(null)

    await expect(api.products.setMediaOrder('p-1', ['a'])).resolves.toEqual({
      write: null,
      message: '',
    })
  })
})
