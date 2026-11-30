import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from './client.ts'
import { api } from './endpoints.ts'

vi.mock('./client.ts', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const get = vi.mocked(apiClient.get)
const post = vi.mocked(apiClient.post)

/** The guide's own return example (order #18375). */
const RETURN = {
  id: 'ret-1',
  name: '#18375-R1',
  order_name: '#18375',
  status: 'CLOSED',
  total_quantity: 1,
  created_in: 'shopify',
  created_by_name: null,
  lines: [
    {
      id: 'line-1',
      title: 'Ripple Paper Cup Hot - Kraft',
      quantity: 1,
      restocked_quantity: 1,
      refunded_quantity: 1,
      unprocessed_quantity: 0,
      reason: 'Unknown',
    },
  ],
  labels: [],
  refunds: [{ total_refunded: '47.40' }],
  actions: ['reopen'],
}

const envelope = (key: string, value: unknown) => ({
  code: 200,
  status: 'success',
  message: 'OK',
  [key]: value,
})

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

describe('the read calls', () => {
  it('#1 GET /returns sends the filters and reads returns, counts and paging', async () => {
    get.mockResolvedValue({
      ...envelope('returns', [RETURN]),
      counts: { requested: 2, CLOSED: '5' },
      page: 1,
      page_size: 25,
      total: 7,
      total_pages: 1,
    })
    const params = { status: 'CLOSED', days: 30, shop: 'polymer-uk', page: 1 } as const
    const list = await api.returns.list(params)

    expect(get).toHaveBeenCalledWith('/returns', { params })
    expect(list.counts).toEqual({ REQUESTED: 2, CLOSED: 5 })
    expect(list.total).toBe(7)
    expect(list.items[0]).toMatchObject({
      name: '#18375-R1',
      refundedTotal: 47.4,
      restockedQuantity: 1,
      actions: ['reopen'],
    })
  })

  it('#2 and #3 read one return and an order’s returns, with refresh=true when asked', async () => {
    get.mockResolvedValueOnce(envelope('return', RETURN))
    expect((await api.returns.detail('18375-R1')).id).toBe('ret-1')
    expect(get).toHaveBeenLastCalledWith('/returns/18375-R1')

    get.mockResolvedValue(envelope('returns', [RETURN]))
    await api.returns.forOrder('order-1', 'polymer-uk')
    expect(get).toHaveBeenLastCalledWith('/orders/order-1/returns', {
      params: { shop: 'polymer-uk' },
    })
    await api.returns.forOrder('order-1', 'polymer-uk', true)
    expect(get.mock.lastCall?.[1]?.params).toEqual({
      shop: 'polymer-uk',
      refresh: true,
    })
  })

  it('says so, rather than showing "no returns", when a read can’t be understood', async () => {
    get.mockResolvedValue({ message: 'OK' })
    await expect(api.returns.forOrder('order-1', null)).rejects.toThrow(
      /not in the expected form/,
    )
  })

  it('#4 reads the returnable items and Shopify’s reasons', async () => {
    get.mockResolvedValue(
      envelope('returnable', {
        items: [
          {
            fulfillment_line_item_id: 51234567890,
            title: 'Gloves',
            quantity_returnable: 2,
            price: '4.00',
          },
        ],
        reasons: [
          { handle: 'changed-my-mind', name: 'Changed my mind' },
          'damaged-or-defective',
        ],
      }),
    )
    const answer = await api.returns.returnable('order-1', 'polymer-uk')

    expect(get.mock.lastCall?.[0]).toBe('/orders/order-1/returnable')
    expect(answer.items[0]).toMatchObject({
      fulfillmentLineItemId: 51234567890,
      quantityReturnable: 2,
      price: 4,
    })
    expect(answer.reasons).toEqual([
      { value: 'changed-my-mind', label: 'Changed my mind' },
      { value: 'damaged-or-defective', label: 'Damaged or defective' },
    ])
  })
})

describe('the calculations', () => {
  it('#5 shows Shopify’s figures as sent (the guide’s order #18498)', async () => {
    post.mockResolvedValue(
      envelope('calculation', { subtotal: '4.00', tax: 0.8, expected_refund: '4.80' }),
    )
    const body = {
      lines: [{ fulfillment_line_item_id: 51234567890, quantity: 1 }],
      return_shipping_fee: 0,
    }
    const figures = await api.returns.calculateReturn('order-1', 'polymer-uk', body)

    expect(post.mock.lastCall?.slice(0, 2)).toEqual([
      '/orders/order-1/returns/calculate',
      body,
    ])
    expect(figures.total).toBe(4.8)
    expect(figures.rows.map((row) => [row.label, row.value])).toEqual([
      ['Items', 4],
      ['VAT', 0.8],
    ])
  })

  it('#11 and #16 post to their own addresses', async () => {
    post.mockResolvedValue(envelope('calculation', { total: 10 }))
    await api.returns.calculateProcess('ret-1', {})
    expect(post.mock.lastCall?.[0]).toBe('/returns/ret-1/process/calculate')
    await api.returns.calculateRefund('order-1', null, { full_refund: true })
    expect(post.mock.lastCall?.[0]).toBe('/orders/order-1/refunds/calculate')
  })
})

describe('the buttons', () => {
  beforeEach(() => {
    post.mockResolvedValue(envelope('result', { return: RETURN, warnings: [] }))
  })

  const sent = () => post.mock.lastCall?.slice(0, 2)

  it('#6 to #10 and #12 to #15 each make one POST with the documented body', async () => {
    const create = {
      lines: [
        {
          fulfillment_line_item_id: 51234567890,
          quantity: 1,
          reason: 'received-the-wrong-item',
          note: 'Ordered 10x14, needed 12x16',
          restocking_fee_percent: 0,
        },
      ],
      return_shipping_fee: 0,
    }
    await api.returns.create('order-1', 'polymer-uk', create)
    expect(sent()).toEqual(['/orders/order-1/returns', create])
    await api.returns.approve('ret-1', true)
    expect(sent()).toEqual(['/returns/ret-1/approve', { notify_customer: true }])
    const decline = {
      reason: 'return_period_ended',
      note: 'Our returns window is 30 days.',
      notify_customer: true,
    } as const
    await api.returns.decline('ret-1', decline)
    expect(sent()).toEqual(['/returns/ret-1/decline', decline])
    await api.returns.addLabel('ret-1', { tracking_number: 'RM123456789GB' })
    expect(sent()).toEqual(['/returns/ret-1/label', { tracking_number: 'RM123456789GB' }])
    const lines = [{ line_id: 'line-1', quantity: 1, disposition: 'restocked' as const }]
    await api.returns.restock('ret-1', lines)
    expect(sent()).toEqual(['/returns/ret-1/restock', { lines }])
    await api.returns.process('ret-1', {})
    expect(sent()).toEqual(['/returns/ret-1/process', {}])
    for (const button of ['cancel', 'close', 'reopen'] as const) {
      await api.returns[button]('ret-1')
      expect(sent()).toEqual([`/returns/ret-1/${button}`, {}])
    }
  })

  it('#17 sends the Idempotency-Key header', async () => {
    await api.returns.refund('order-1', 'polymer-uk', { amount: 5 }, 'key-1')

    expect(post).toHaveBeenCalledWith(
      '/orders/order-1/refunds',
      { amount: 5 },
      expect.objectContaining({
        headers: { 'Idempotency-Key': 'key-1' },
        params: { shop: 'polymer-uk' },
      }),
    )
  })

  it('never fails after a change, even when the answer can’t be read', async () => {
    post.mockResolvedValue({ message: 'Done', result: { return: { odd: true } } })
    expect(await api.returns.process('ret-1', {})).toEqual({
      message: 'Done',
      warnings: [],
      return: null,
    })
    post.mockResolvedValue(null)
    expect((await api.returns.close('ret-1')).return).toBeNull()
  })
})
