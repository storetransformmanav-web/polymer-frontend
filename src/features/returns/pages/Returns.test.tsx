import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { parseReturn, type ReturnRecord } from '../../../lib/api/returns.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { OrderReturnsPanel } from '../components/OrderReturnsPanel.tsx'
import { RETURN_LIST_SCREEN, type ReturnScreen } from '../utils/screen.ts'
import { ReturnsPage } from './ReturnsPage.tsx'

vi.mock('../../../lib/api/endpoints.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../lib/api/endpoints.ts')>()),
  api: {
    returns: Object.fromEntries(
      [
        'list',
        'detail',
        'forOrder',
        'returnable',
        'calculateReturn',
        'create',
        'approve',
        'decline',
        'addLabel',
        'restock',
        'calculateProcess',
        'process',
        'cancel',
        'close',
        'reopen',
        'calculateRefund',
        'refund',
      ].map((name) => [name, vi.fn()]),
    ),
    inventory: { locations: vi.fn() },
    auth: {},
  },
}))

const returns = vi.mocked(api.returns)

function makeReturn(actions: string[], status = 'OPEN'): ReturnRecord {
  return parseReturn({
    id: 'ret-1',
    name: '#18412-R1',
    order_number: 18412,
    status,
    created_in: 'crm',
    created_by_name: 'Claudia',
    customer_name: 'Harbour Print Ltd',
    lines: [
      {
        id: 'line-1',
        title: 'Black Mailing Bags',
        quantity: 1,
        restocked_quantity: 0,
        refunded_quantity: 0,
        unprocessed_quantity: 1,
      },
    ],
    labels: [],
    refunds: [],
    actions,
  }) as ReturnRecord
}

const figures = {
  rows: [{ key: 'subtotal', label: 'Items', value: 24.5, deduction: false }],
  total: 29.4,
  maximum: null,
  currency: 'GBP',
  warnings: [],
  message: '',
}

const done = { message: 'Done in Shopify.', warnings: [], return: null }

const ORDER = {
  id: 'order-1',
  shop: 'polymer-uk',
  currency: 'GBP',
  shippingCharged: '9.58',
  lines: [
    {
      id: 'li-1',
      title: 'Pizza Box',
      variantTitle: null,
      sku: 'PB1',
      imageUrl: null,
      price: '12.50',
      quantity: 2,
      unshipped: 2,
    },
  ],
}

const onChanged = vi.fn()

function Panel({ start }: { start: ReturnScreen }) {
  const [screenState, setScreen] = useState(start)
  return (
    <OrderReturnsPanel
      order={ORDER}
      screen={screenState}
      onScreen={setScreen}
      onChanged={onChanged}
    />
  )
}

const renderPanel = (start: ReturnScreen = RETURN_LIST_SCREEN) => {
  const user = userEvent.setup()
  renderWithProviders(<Panel start={start} />)
  return user
}

beforeEach(() => {
  vi.mocked(api.inventory.locations).mockResolvedValue([])
  returns.forOrder.mockResolvedValue([makeReturn(['label', 'process', 'close'])])
  returns.calculateProcess.mockResolvedValue(figures)
  returns.calculateRefund.mockResolvedValue(figures)
  returns.calculateReturn.mockResolvedValue(figures)
})

afterEach(() => vi.resetAllMocks())

const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('the order’s Returns tab', () => {
  it('shows exactly the buttons in the return’s actions', async () => {
    renderPanel()
    const card = within(await screen.findByRole('region', { name: 'Return #18412-R1' }))
    expect(card.getAllByRole('button').map((item) => item.textContent)).toEqual([
      'Add return label',
      'Close return',
      'Restock and refund',
    ])
  })

  it('asks before closing: nothing is sent until "Yes"', async () => {
    returns.close.mockResolvedValue(done)
    const user = renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Close return' }))
    expect(returns.close).not.toHaveBeenCalled()
    await user.click(button('Yes, close return'))

    await screen.findByText('Done in Shopify.')
    expect(returns.close).toHaveBeenCalledTimes(1)
    expect(returns.close).toHaveBeenCalledWith('ret-1')
    expect(onChanged).toHaveBeenCalled()
  })

  it('keeps a refusal inside the window', async () => {
    returns.close.mockRejectedValue(
      new ApiError('The return is already closed.', { status: 409 }),
    )
    const user = renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Close return' }))
    await user.click(button('Yes, close return'))

    const dialog = screen.getByRole('alertdialog')
    expect(
      await within(dialog).findByText('The return is already closed.'),
    ).toBeInTheDocument()
  })

  it('adds a label only once it has a link or a number', async () => {
    returns.addLabel.mockResolvedValue(done)
    const user = renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Add return label' }))
    const dialog = within(screen.getByRole('alertdialog'))
    await user.click(dialog.getByRole('button', { name: 'Add return label' }))
    expect(returns.addLabel).not.toHaveBeenCalled()

    await user.type(dialog.getByLabelText('Tracking number'), 'RM123')
    await user.click(dialog.getByRole('button', { name: 'Add return label' }))
    await waitFor(() =>
      expect(returns.addLabel).toHaveBeenCalledWith('ret-1', {
        tracking_number: 'RM123',
        notify_customer: true,
      }),
    )
  })

  it('restock and refund shows Shopify’s amount, asks, then sends once', async () => {
    returns.process.mockResolvedValue(done)
    const user = renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Restock and refund' }))
    await user.click(
      await screen.findByRole(
        'button',
        { name: 'Restock and refund £29.40' },
        { timeout: 3000 },
      ),
    )
    expect(returns.process).not.toHaveBeenCalled()
    await user.click(button('Yes, refund £29.40'))

    await screen.findByText('Done in Shopify.')
    expect(returns.process).toHaveBeenCalledTimes(1)
    expect(returns.process).toHaveBeenCalledWith('ret-1', {
      lines: null,
      refund_shipping: { full: false, amount: null },
      refund_to: 'original_payment',
      amount: null,
      notify_customer: true,
    })
  })

  it('after no clear answer to a refund, a second go is blocked', async () => {
    returns.process.mockRejectedValue(new ApiError('The request timed out.'))
    const user = renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Restock and refund' }))
    await user.click(
      await screen.findByRole(
        'button',
        { name: 'Restock and refund £29.40' },
        { timeout: 3000 },
      ),
    )
    await user.click(button('Yes, refund £29.40'))

    expect(await screen.findByText(/may already have done this/)).toBeInTheDocument()
    expect(button('Yes, refund £29.40')).toBeDisabled()
  })

  it('a goodwill refund sends only the amount, with an Idempotency-Key', async () => {
    returns.refund.mockResolvedValue({
      ...done,
      warnings: ['Nothing was refunded; the amount owed went down.'],
    })
    const user = renderPanel({ kind: 'refund' })
    await user.type(screen.getByLabelText('Goodwill amount (£)'), '5')
    await user.click(button('Refund £5.00'))
    await user.click(button('Yes, refund £5.00'))

    expect(await screen.findByText(/the amount owed went down/)).toBeInTheDocument()
    expect(returns.refund).toHaveBeenCalledWith(
      'order-1',
      'polymer-uk',
      { amount: 5, refund_to: 'original_payment', notify_customer: true },
      expect.stringMatching(/^[0-9a-f-]{36}$/),
    )
    expect(returns.calculateRefund).not.toHaveBeenCalled()
  })

  it('creates a return: a reason is required, then it asks, then opens the label window', async () => {
    returns.returnable.mockResolvedValue({
      items: [
        {
          fulfillmentLineItemId: 51234567890,
          title: 'Gloves',
          variantTitle: null,
          sku: null,
          imageUrl: null,
          price: 4,
          quantityReturnable: 1,
        },
      ],
      reasons: [{ value: 'changed-my-mind', label: 'Changed my mind' }],
      currency: 'GBP',
    })
    returns.create.mockResolvedValue({
      ...done,
      return: makeReturn(['label']),
    })
    const user = renderPanel({ kind: 'return' })
    await user.selectOptions(await screen.findByLabelText('Return shipping'), 'label')
    await user.click(button('One more: Gloves'))
    await user.click(button('Create return'))
    expect(screen.getByText('Choose a reason.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).toBeNull()

    await user.selectOptions(
      screen.getByLabelText('Reason for Gloves'),
      'changed-my-mind',
    )
    await user.click(button('Create return'))
    await user.click(button('Yes, create return'))

    await waitFor(() => expect(returns.create).toHaveBeenCalledTimes(1))
    expect(returns.create).toHaveBeenCalledWith('order-1', 'polymer-uk', {
      lines: [
        {
          fulfillment_line_item_id: 51234567890,
          quantity: 1,
          reason: 'changed-my-mind',
          restocking_fee_percent: 0,
        },
      ],
      return_shipping_fee: 0,
      notify_customer: true,
    })
    expect(
      await screen.findByRole('alertdialog', {
        name: 'Add a return label to #18412-R1',
      }),
    ).toBeInTheDocument()
  })

  it('reads Shopify again with "Refresh from Shopify"', async () => {
    const user = renderPanel()
    await screen.findByRole('region', { name: 'Return #18412-R1' })
    await user.click(button('Refresh from Shopify'))
    await waitFor(() =>
      expect(returns.forOrder).toHaveBeenCalledWith('order-1', 'polymer-uk', true),
    )
  })
})

describe('the Returns page', () => {
  it('lists the returns with counts and opens one in a tab, approving a request', async () => {
    const record = makeReturn(['approve', 'decline'], 'REQUESTED')
    returns.list.mockResolvedValue({
      items: [record],
      counts: { REQUESTED: 1 },
      page: 1,
      pageSize: 25,
      total: 1,
      totalPages: 1,
    })
    returns.detail.mockResolvedValue(record)
    returns.approve.mockResolvedValue(done)
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/returns/*" element={<ReturnsPage />} />
      </Routes>,
      { route: '/returns' },
    )

    await user.click(await screen.findByRole('button', { name: 'View return #18412-R1' }))
    expect(returns.list).toHaveBeenCalledWith({
      days: 30,
      order: 'desc',
      page: 1,
      page_size: 25,
    })
    expect(
      screen.getByRole('option', { name: 'Requested (1)', hidden: true }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Open returns' })).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    await user.click(button('Approve return'))
    await waitFor(() => expect(returns.approve).toHaveBeenCalledWith('ret-1', true))

    await user.click(button('Close #18412-R1'))
    expect(screen.queryByRole('navigation', { name: 'Open returns' })).toBeNull()
  })
})
