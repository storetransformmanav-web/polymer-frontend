import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { shopSelected } from '../../../app/store/shopSlice.ts'
import { ApiError } from '../../../lib/api/ApiError.ts'
import {
  api,
  type OrderListItem,
  type OrderListParams,
  type OrderListResponse,
} from '../../../lib/api/endpoints.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { OrdersPage } from './OrdersPage.tsx'

vi.mock('../../../lib/api/endpoints.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../lib/api/endpoints.ts')>()),
  api: {
    orders: { list: vi.fn(), summary: vi.fn(), channels: vi.fn() },
    products: {},
    customers: {},
    auth: {},
  },
}))

const TOTAL = 60
const SHOP = {
  key: 'polymer-uk',
  name: 'Packaging By Polymer',
  domain: 'polymer-uk-ltd.myshopify.com',
  currency: 'GBP',
}

/**
 * Order #N: #1 is a guest checkout (no customer in the CRM), #2 was partly refunded and
 * cancelled, #3 is paid and fulfilled, #5 is pending and on hold; the rest are authorized.
 */
function makeOrder(n: number): OrderListItem {
  const guest = n === 1
  return {
    id: `order-${n}`,
    shopify_id: 14000000000000 + n,
    name: `#${17000 + n}`,
    order_number: 17000 + n,
    email: `buyer${n}@example.com`,
    customer: guest
      ? { id: null, full_name: null, email: null, phone: null, orders_count: null }
      : {
          id: `cust-${n}`,
          full_name: `Customer ${n}`,
          email: `buyer${n}@example.com`,
          phone: null,
          orders_count: n,
        },
    shop: SHOP,
    currency: 'GBP',
    subtotal_price: '12.50',
    total_discounts: '0.00',
    total_shipping: '9.58',
    total_tax: '4.42',
    total_price: n === 3 ? '193.50' : '26.50',
    total_refunded: n === 2 ? '5.00' : '0.00',
    net_payment: n === 3 ? '193.50' : '0.00',
    financial_status:
      n === 3
        ? 'PAID'
        : n === 5
          ? 'PENDING'
          : n === 2
            ? 'PARTIALLY_REFUNDED'
            : 'AUTHORIZED',
    fulfillment_status:
      n === 3
        ? 'FULFILLED'
        : n === 5
          ? 'ON_HOLD'
          : n === 4
            ? 'PARTIALLY_FULFILLED'
            : 'UNFULFILLED',
    return_status: 'NO_RETURN',
    payment_gateway_names: [n === 5 ? 'manual' : 'shopify_payments'],
    source_name: n === 5 ? '4974139' : n === 6 ? 'shopify_draft_order' : 'web',
    channel: 'Online Store',
    tags:
      n === 6
        ? ['b2b', 'Expected Delivery Day: Wednesday', 'VIP']
        : ['Expected Delivery Day: Wednesday'],
    items_count: n + 1,
    line_items_preview: ['Pizza Box White Plain, Square', 'White Paper Carrier Bag'],
    shopify_created_at: '2026-10-22T07:48:51Z',
    shopify_updated_at: '2026-10-22T07:48:59Z',
    cancelled_at: n === 2 ? '2026-10-22T09:00:00Z' : null,
    closed_at: null,
  }
}

/** A fake server: 60 orders, paged by the request's page/page_size, with the API's `totals`. */
function respond(params: OrderListParams): OrderListResponse {
  const page = params.page ?? 1
  const pageSize = params.page_size ?? 20
  const matches = params.search === 'nomatch' ? 0 : TOTAL
  const start = (page - 1) * pageSize
  const count = Math.max(0, Math.min(pageSize, matches - start))

  return {
    items: Array.from({ length: count }, (_, i) => ({
      ...makeOrder(start + i + 1),
      ...(params.order_status ? { order_status: params.order_status } : {}),
      ...(params.financial_status
        ? { financial_status: params.financial_status.split(',')[0] }
        : {}),
      ...(params.fulfillment_status
        ? { fulfillment_status: params.fulfillment_status }
        : {}),
    })),
    totals: {
      orders: matches,
      total_price: '593213.32',
      total_refunded: '1452.65',
      net_payment: '375118.93',
    },
    page,
    page_size: pageSize,
    total: matches,
    total_pages: Math.max(1, Math.ceil(matches / pageSize)),
    has_next: start + count < matches,
    sort: params.sort ?? 'created_at',
    order: params.order ?? 'desc',
  }
}

const list = vi.mocked(api.orders.list)
const summary = vi.mocked(api.orders.summary)
// One-row requests are the fulfillment choices' counts, not pages of the list.
const isCountQuery = (params: OrderListParams) => params.page_size === 1
const pageCalls = () => list.mock.calls.filter(([params]) => !isCountQuery(params))
const callsForPage = (page: number) =>
  pageCalls().filter(([params]) => params.page === page).length

describe('OrdersPage', () => {
  beforeEach(() => {
    // The Columns menu's choice is remembered in the browser: every test starts from the default.
    window.localStorage.clear()
    list.mockImplementation((params) => Promise.resolve(respond(params)))
    vi.mocked(api.orders.channels).mockResolvedValue([
      { source: 'web', channel: 'Online Store', orders: 1041 },
    ])
    summary.mockResolvedValue({
      cards: {},
      statuses: [],
      channels: [],
      currency: null,
      mixedCurrencies: false,
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('loads the first page from the API with the default query', async () => {
    renderWithProviders(<OrdersPage />)

    expect(await screen.findByText('17002')).toBeInTheDocument()
    // The page starts on the last 30 days, so the first request carries that range.
    expect(list).toHaveBeenCalledWith({
      sort: 'created_at',
      order: 'desc',
      page: 1,
      page_size: 25,
      from: expect.any(String),
      to: expect.any(String),
    })
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1 to 25 of 60 entries')
  })

  it('shows these columns: order number, created date, customer name, email, financial and fulfillment status, items, total price, and the view button', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const table = within(screen.getByRole('table'))
    const row = (name: string) => table.getByText(name).closest('tr')!
    expect(
      table.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual([
      'Order',
      'Created date',
      'Customer name',
      'Email',
      'Channel',
      'Order status',
      'Payment status',
      'Fulfillment status',
      'Items',
      'Total price',
      'Actions',
    ])

    // #3: Customer 3, paid and fulfilled, 4 items, £193.50.
    const paid = within(row('17003'))
    const cells = paid.getAllByRole('cell').map((cell) => cell.textContent)
    // (cells[1] is the created date, in the store's time: "22 Oct at 10:20 am".)
    expect([cells[0], ...cells.slice(2, 10)]).toEqual([
      '17003',
      'Customer 3',
      'buyer3@example.com',
      'Online Store',
      '—',
      'Paid',
      'Fulfilled',
      '4',
      '£193.50',
    ])
    expect(paid.getByRole('button', { name: 'View order 17003' })).toBeInTheDocument()

    // Nothing else of the order is in the table: no products.
    expect(paid.queryByText(/Pizza Box/)).toBeNull()
    // #5 is pending and on hold; #4 is partly fulfilled.
    expect(within(row('17005')).getByText('Pending')).toBeInTheDocument()
    expect(within(row('17005')).getByText('On hold')).toBeInTheDocument()
    expect(within(row('17004')).getByText('Partially fulfilled')).toBeInTheDocument()
  })

  it('shows the order number only in the Order column — no hashtag, no products', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    // (A cancelled order's cell also carries a hidden "Cancelled order" for screen readers.)
    const button = screen.getByText('17002').closest('button')!
    expect(button).toHaveTextContent(/^17002$/)
    expect(screen.queryByText(/Pizza Box White Plain/)).toBeNull()
    expect(screen.queryByText(/White Paper Carrier Bag/)).toBeNull()
  })

  it('sorts table columns from their headers and keeps the direction in sync', async () => {
    const user = userEvent.setup()
    const { store } = renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const createdHeader = screen.getByRole('columnheader', { name: /Created date/ })
    expect(createdHeader).toHaveAttribute('aria-sort', 'descending')

    await user.click(within(createdHeader).getByRole('button', { name: 'Created date' }))
    expect(createdHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(store.getState().orders.filters).toMatchObject({
      sort: 'created_at',
      order: 'asc',
      page: 1,
    })

    const orderHeader = screen.getByRole('columnheader', { name: /^Order(?! status)/ })
    await user.click(within(orderHeader).getByRole('button', { name: 'Order' }))
    expect(orderHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(store.getState().orders.filters).toMatchObject({
      sort: 'name',
      order: 'asc',
      page: 1,
    })
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: 'name', order: 'asc', page: 1 }),
      ),
    )

    await user.click(within(orderHeader).getByRole('button', { name: 'Order' }))
    expect(orderHeader).toHaveAttribute('aria-sort', 'descending')
    expect(store.getState().orders.filters).toMatchObject({
      sort: 'name',
      order: 'desc',
      page: 1,
    })
  })

  it('opens the customer’s own page from their name — and a guest has no link', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const named = within(screen.getByText('17002').closest('tr')!)
    expect(named.getByRole('link', { name: 'Customer 2' })).toHaveAttribute(
      'href',
      '/orders/customer/cust-2',
    )
    // #1 is a guest checkout (no customer in the CRM): nothing to open.
    const guest = within(screen.getByText('17001').closest('tr')!)
    expect(guest.queryByRole('link')).toBeNull()
  })

  it('shows the customer object’s name and email, and dashes for a guest checkout — not the order’s own email', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17001')

    const customer = within(screen.getByText('17002').closest('tr')!)
    expect(customer.getByText('Customer 2')).toBeInTheDocument()
    expect(customer.getByText('buyer2@example.com')).toBeInTheDocument()

    // #1 was placed by someone who is not a customer in the CRM (every field null): its own
    // email (buyer1@…) is not shown as the customer. Name and email are dashes.
    const guest = screen.getByText('17001').closest('tr')!
    expect(within(guest).queryByText('buyer1@example.com')).toBeNull()
    const cells = within(guest).getAllByRole('cell')
    expect(cells[2]).toHaveTextContent('—')
    expect(cells[3]).toHaveTextContent('—')
  })

  it('marks a cancelled order’s row, and a part-refunded one by its payment pill', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const row = within(screen.getByText('17002').closest('tr')!)
    expect(row.getByText('Cancelled order')).toBeInTheDocument()
    expect(row.getByText('Partially refunded')).toBeInTheDocument()
    expect(
      within(screen.getByText('17003').closest('tr')!).queryByText('Cancelled order'),
    ).toBeNull()
  })

  it('shows the totals of every matching order, from the API', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    // The four figures of the API's `totals`, in its order: orders, total_price,
    // total_refunded, net_payment (the fake server's totals say 60 orders).
    const card = (label: string) =>
      screen.getAllByText(label)[0].parentElement!.parentElement!
    expect(within(card('Orders')).getByText('60')).toBeInTheDocument()
    expect(within(card('Total price')).getByText('£593,213.32')).toBeInTheDocument()
    expect(within(card('Total refunded')).getByText('£1,452.65')).toBeInTheDocument()
    expect(within(card('Net payment')).getByText('£375,118.93')).toBeInTheDocument()
    // Exactly four figures, and no worked-out ones.
    expect(screen.queryByText('Avg order value')).not.toBeInTheDocument()
    expect(screen.queryByText('Revenue')).not.toBeInTheDocument()
  })

  it('searches after a short pause, returns to page 1, and recovers from an empty result', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    await user.type(screen.getByRole('searchbox', { name: 'Search orders' }), 'nomatch')

    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'nomatch', page: 1 }),
      ),
    )
    expect(await screen.findByText('No orders found')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear all filters' }))
    expect(await screen.findByText('17002')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Search orders' })).toHaveValue('')
  })

  it('filters by the fulfillment dropdown and by payment', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.selectOptions(screen.getByLabelText('Fulfillment status'), 'UNFULFILLED')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ fulfillment_status: 'UNFULFILLED', page_size: 25 }),
      ),
    )
    expect(screen.getByLabelText('Fulfillment status')).toHaveValue('UNFULFILLED')

    await user.selectOptions(screen.getByLabelText('Payment'), 'PAID')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({
          fulfillment_status: 'UNFULFILLED',
          financial_status: 'PAID',
          page: 1,
        }),
      ),
    )
  })

  it('filters Refunded Orders to fully and partially refunded orders', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    await user.click(screen.getByRole('button', { name: 'Refunded Orders: —' }))

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          financial_status: 'REFUNDED,PARTIALLY_REFUNDED',
          page: 1,
        }),
      ),
    )

    await user.click(screen.getByRole('button', { name: 'Filters' }))
    expect(screen.getByLabelText('Payment')).toHaveValue('REFUNDED,PARTIALLY_REFUNDED')
  })

  it('asks for no status on "All Orders"', async () => {
    const user = userEvent.setup()
    const { store } = renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.selectOptions(screen.getByLabelText('Fulfillment status'), 'ON_HOLD')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ fulfillment_status: 'ON_HOLD' }),
      ),
    )

    await user.selectOptions(screen.getByLabelText('Fulfillment status'), '')

    // Cached already, so it shows at once; the filter is simply cleared.
    expect(screen.getByLabelText('Fulfillment status')).toHaveValue('')
    expect(store.getState().orders.filters.fulfillment).toBe('')
    expect(screen.getByText('17002')).toBeInTheDocument()
  })

  it('starts with the filter grid collapsed and reveals it from the Filters button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const toggle = screen.getByRole('button', { name: 'Filters' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('order-filter-grid')).toHaveAttribute('inert')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('order-filter-grid')).not.toHaveAttribute('inert')
  })

  it('sends sort and order (Source, Cancelled and the totals are not filters any more)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))

    expect(screen.queryByLabelText('Source')).toBeNull()
    expect(screen.queryByLabelText('Cancelled')).toBeNull()
    expect(screen.queryByLabelText('Min total')).toBeNull()
    expect(screen.queryByLabelText('Max total')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Sort by'), 'total')
    await user.selectOptions(screen.getByLabelText('Order'), 'asc')

    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: 'total',
          order: 'asc',
          page: 1,
        }),
      ),
    )
  })

  it('filters by a date range, sent as the first and last moment of the days', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))

    await user.click(screen.getByRole('button', { name: /^Date range:/ }))
    await user.click(screen.getByRole('option', { name: 'Last 7 Days' }))

    await waitFor(() => {
      const withDates = pageCalls().find(([params]) => params.from && params.to)
      expect(withDates).toBeDefined()
      const { from, to } = withDates![0]
      // Whole days on the store's clock: 00:00 … 23:59 in the store's time zone.
      const clock = (iso: string) =>
        new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Europe/London',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(new Date(iso))
      expect(clock(from!)).toBe('00:00')
      expect(clock(to!)).toBe('23:59')
      expect(new Date(to!).getTime()).toBeGreaterThan(new Date(from!).getTime())
    })
  })

  it('offers tags and payment gateways seen so far and filters by them', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))

    // The Tag filter is a dropdown with a search box (every tag the store has, plus the ones seen).
    await user.click(screen.getByRole('combobox', { name: 'Tag' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search tag' }), 'b2')
    await user.click(await screen.findByRole('option', { name: 'b2b' }))
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ tag: 'b2b' })),
    )

    const gateway = screen.getByLabelText('Payment gateway')
    expect(within(gateway).getByRole('option', { name: 'manual' })).toBeInTheDocument()
    await user.selectOptions(gateway, 'manual')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ tag: 'b2b', gateway: 'manual' }),
      ),
    )
  })

  it('queries the store picked in the top bar', async () => {
    const { store } = renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    expect(list.mock.calls.every(([params]) => !('shop' in params))).toBe(true)

    store.dispatch(shopSelected('polymer-uk'))

    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ shop: 'polymer-uk', page: 1 }),
      ),
    )
  })

  it('opens with page 1 only, asks for another page when its button is clicked, and re-visits pages from cache', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    // Nothing but page 1 is requested when the page opens, or when a button is hovered…
    expect(callsForPage(2)).toBe(0)
    await user.hover(screen.getByRole('button', { name: 'Page 2' }))
    expect(callsForPage(2)).toBe(0)

    // …page 2 is requested by the click.
    await user.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(await screen.findByText('17026')).toBeInTheDocument()
    expect(callsForPage(2)).toBe(1)
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 26 to 50 of 60')
    const callsBefore = pageCalls().length

    await user.click(screen.getByRole('button', { name: 'Page 1' }))
    // Back on a page seen before: shown at once, from the cache.
    expect(screen.getByText('17002')).toBeInTheDocument()

    // Page 1 was never fetched a second time, and going back asked for nothing new.
    expect(callsForPage(1)).toBe(1)
    expect(pageCalls().length - callsBefore).toBe(0)
  })

  it('shows a status visited before again with no loading, from the cache', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.selectOptions(screen.getByLabelText('Fulfillment status'), 'FULFILLED')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ fulfillment_status: 'FULFILLED', page_size: 25 }),
      ),
    )
    await screen.findByText('17002')

    list.mockClear()
    await user.selectOptions(screen.getByLabelText('Fulfillment status'), '')

    // The rows are there in the same render, with no loading state in between.
    expect(screen.getByText('17002')).toBeInTheDocument()
    expect(screen.queryByText('Loading orders…')).not.toBeInTheDocument()
    expect(callsForPage(1)).toBe(0)
  })

  it('changes the page size', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    await user.selectOptions(screen.getByLabelText('Entries per page'), '10')

    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ page_size: 10, page: 1 }),
      ),
    )
    expect(await screen.findByText(/Showing/)).toHaveTextContent('Showing 1 to 10 of 60')
  })

  it('shows the backend error and recovers on retry', async () => {
    // The list request fails once; the tabs' count requests are unaffected.
    let failList = true
    list.mockImplementation((params) =>
      failList && !isCountQuery(params)
        ? Promise.reject(new ApiError('Not logged in.', { status: 401 }))
        : Promise.resolve(respond(params)),
    )
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)

    expect(await screen.findByText("Couldn't load orders")).toBeInTheDocument()
    expect(screen.getByText('Not logged in.')).toBeInTheDocument()

    failList = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('17002')).toBeInTheDocument()
  })

  it('asks for the list once per filter change, with a count on the chosen choice only', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    const before = list.mock.calls.length

    const select = screen.getByLabelText('Fulfillment status')
    await user.selectOptions(select, 'UNFULFILLED')

    expect(
      await within(select).findByRole('option', { name: 'Unfulfilled (60)' }),
    ).toBeInTheDocument()
    expect(within(select).getByRole('option', { name: 'Fulfilled' })).toBeInTheDocument()
    expect(list.mock.calls.length).toBe(before + 1)
  })

  it('keeps the previous results on screen, dimmed, while a new query loads', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    // Anything new never arrives.
    list.mockImplementation((params) =>
      isCountQuery(params)
        ? Promise.resolve(respond(params))
        : new Promise<never>(() => undefined),
    )
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.selectOptions(screen.getByLabelText('Sort by'), 'total')

    expect(screen.getByText('17002')).toBeInTheDocument()
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true')

    // Another status: the old rows go, so they never look like its answer.
    await user.selectOptions(screen.getByLabelText('Fulfillment status'), 'UNFULFILLED')
    expect(screen.queryByText('17002')).not.toBeInTheDocument()
  })

  it('has the order-management layout: figures, then one card with the search row (order date, Filters, Clear All), then the table', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const order = (element: HTMLElement) =>
      [...document.querySelectorAll('*')].indexOf(element)
    const kpi = screen.getAllByText('Total price')[0]
    const search = screen.getByRole('searchbox', { name: 'Search orders' })
    const table = screen.getByRole('table')
    expect(order(kpi)).toBeLessThan(order(search))
    expect(order(search)).toBeLessThan(order(table))
    // No fulfillment tab strip any more: it is the first field of the Filters grid.
    expect(
      screen.queryByRole('group', { name: 'Filter by fulfillment' }),
    ).not.toBeInTheDocument()
    const grid = document.getElementById('order-filter-grid')!
    expect(grid).toContainElement(screen.getByLabelText('Fulfillment status'))
    expect(grid.querySelector('select')).toBe(screen.getByLabelText('Fulfillment status'))
    // The Filters button and Clear All sit in the search row, in the same card.
    expect(search.closest('section')).toContainElement(
      screen.getByRole('button', { name: 'Filters' }),
    )
    expect(search.closest('section')).toContainElement(
      screen.getByRole('button', { name: 'Clear All' }),
    )
    // The date range is in the search row, not in the collapsed grid.
    expect(screen.getByText('Order Date')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Date range:/ })).toBeVisible()
    expect(grid).toHaveAttribute('inert')
  })

  it('fills the height it is given, with the table scrolling in its own box under a sticky header', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    // The page and the orders card take the height the layout gives them (lg and up)…
    const card = screen.getByRole('region', { name: 'Orders' })
    expect(card.className).toContain('lg:flex-1')
    expect(card.className).toContain('lg:min-h-0')
    expect(card.parentElement!.className).toContain('lg:flex-1')
    // …and the table scrolls inside its own box, so the page does not have to.
    const table = screen.getByRole('table')
    const box = table.parentElement!
    expect(box.className).toContain('overflow-auto')
    expect(box.className).toContain('flex-1')
    expect(box.className).toContain('min-h-0')
    // Wider than a narrow window: it scrolls sideways instead of squeezing.
    expect(table.style.minWidth).toMatch(/^\d+(\.\d+)?rem$/)
    // The header stays put while the rows scroll.
    for (const header of within(table).getAllByRole('columnheader')) {
      expect(header.className).toContain('sticky')
    }
    // The paging is outside the scrolling box, so it stays in view.
    expect(box.contains(screen.getByText(/Showing/))).toBe(false)
  })

  it('draws no hidden scrollbar any more: the page leaves its own scrollbar alone', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    expect(document.documentElement).not.toHaveAttribute('data-hide-scrollbar')
  })

  it('keeps the filter grid compact: narrow columns, short controls, small text', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')
    await user.click(screen.getByRole('button', { name: 'Filters' }))

    const grid = document.getElementById('order-filter-grid')!.querySelector('.grid')!
    expect(grid.className).toContain('xl:grid-cols-5')
    for (const label of [
      'Fulfillment status',
      'Payment',
      'Payment gateway',
      'Tag',
      'Sort by',
      'Order',
    ]) {
      const select = screen.getByLabelText(label)
      expect(select.className, label).toContain('h-8')
      expect(select.className, label).toContain('text-[0.76rem]')
    }
  })

  it('lines up the status pills: one width, centred in their columns', async () => {
    renderWithProviders(<OrdersPage />)
    await screen.findByText('17002')

    const table = within(screen.getByRole('table'))
    // (The columns are: order, created date, customer, email, channel, then the two statuses.)
    const payment = table.getByRole('columnheader', { name: 'Payment status' })
    expect(payment.className).toContain('text-center')
    expect(payment.style.width).toBe('10rem')

    const fulfillment = table.getByRole('columnheader', { name: 'Fulfillment status' })
    expect(fulfillment.className).toContain('text-center')
    expect(fulfillment.style.width).toBe('10rem')

    // Every pill in the two columns has the same width and is centred in its cell.
    const widths = new Set<string>()
    for (const row of table.getAllByRole('row').slice(1)) {
      for (const index of [5, 6]) {
        const cell = within(row).getAllByRole('cell')[index]
        expect(cell.className).toContain('text-center')
        for (const pill of cell.querySelectorAll('span.rounded-md')) {
          expect(pill.className).toContain('justify-center')
          widths.add(pill.className.match(/w-\[[\d.]+rem\]|w-\d+/)![0])
        }
      }
    }
    expect([...widths]).toEqual(['w-[9.5rem]'])
  })

  describe('the Columns menu', () => {
    const headerNames = () =>
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)

    it('shows the usual columns to begin with', async () => {
      renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')

      expect(headerNames()).toEqual([
        'Order',
        'Created date',
        'Customer name',
        'Email',
        'Channel',
        'Order status',
        'Payment status',
        'Fulfillment status',
        'Items',
        'Total price',
        'Actions',
      ])
    })

    it('opens a list of every column, the shown ones first, with an eye on each', async () => {
      const user = userEvent.setup()
      renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')

      await user.click(screen.getByRole('button', { name: 'Columns' }))

      for (const name of [
        'Created date',
        'Customer name',
        'Email',
        'Channel',
        'Order status',
        'Payment status',
        'Fulfillment status',
        'Items',
        'Total price',
      ]) {
        expect(screen.getByRole('button', { name: `Hide ${name}` })).toBeInTheDocument()
      }
      for (const name of [
        'Store',
        'Payment method',
        'Tags',
        'Products',
        'Return status',
        'Customer phone',
        'Subtotal',
        'Discounts',
        'Shipping',
        'Tax',
        'Refunded',
        'Net payment',
        'Updated date',
        'Closed date',
        'Cancelled date',
      ]) {
        expect(screen.getByRole('button', { name: `Show ${name}` })).toBeInTheDocument()
      }
      expect(screen.queryByRole('combobox', { name: 'Sort by' })).toBeNull()
    })

    it('shows and hides a column at once, and remembers the choice', async () => {
      const user = userEvent.setup()
      const { unmount } = renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')

      await user.click(screen.getByRole('button', { name: 'Columns' }))
      await user.click(screen.getByRole('button', { name: 'Show Store' }))
      await user.click(screen.getByRole('button', { name: 'Hide Items' }))

      expect(headerNames()).toEqual([
        'Order',
        'Created date',
        'Customer name',
        'Email',
        'Channel',
        'Order status',
        'Payment status',
        'Fulfillment status',
        'Total price',
        'Store',
        'Actions',
      ])
      const row = within(screen.getByRole('table')).getByText('17002').closest('tr')!
      expect(within(row).getByText(SHOP.name)).toBeInTheDocument()

      unmount()
      renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')
      expect(headerNames()).toContain('Store')
      expect(headerNames()).not.toContain('Items')
    })

    it('puts a column in order with the arrow keys on its handle', async () => {
      const user = userEvent.setup()
      renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')

      await user.click(screen.getByRole('button', { name: 'Columns' }))
      screen.getByRole('button', { name: 'Move Total price' }).focus()
      await user.keyboard('{ArrowUp}{ArrowUp}')

      expect(headerNames()).toEqual([
        'Order',
        'Created date',
        'Customer name',
        'Email',
        'Channel',
        'Order status',
        'Payment status',
        'Total price',
        'Fulfillment status',
        'Items',
        'Actions',
      ])
    })

    it('Clear All puts the default columns back (and is on while the columns are changed)', async () => {
      const user = userEvent.setup()
      renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')

      const clearAll = screen.getByRole('button', { name: 'Clear All' })
      expect(clearAll).toBeDisabled()

      await user.click(screen.getByRole('button', { name: 'Columns' }))
      await user.click(screen.getByRole('button', { name: 'Show Tags' }))
      expect(headerNames()).toContain('Tags')
      expect(clearAll).toBeEnabled()

      await user.click(clearAll)
      expect(headerNames()).not.toContain('Tags')
      expect(clearAll).toBeDisabled()
    })

    it('sits after the Add order button in the search row', async () => {
      renderWithProviders(<OrdersPage />)
      await screen.findByText('17002')

      const add = screen.getByRole('button', { name: 'Add order' })
      const columns = screen.getByRole('button', { name: 'Columns' })
      expect(
        add.compareDocumentPosition(columns) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })
  })
  describe('status filters', () => {
    const choices = [
      ['Order status', 'open', 'order_status', 'order_status', 'open', 'archived'],
      ['Payment', 'PENDING', 'financial_status', 'financial_status', 'PENDING', 'PAID'],
      [
        'Fulfillment status',
        'FULFILLED',
        'fulfillment_status',
        'fulfillment_status',
        'FULFILLED',
        'UNFULFILLED',
      ],
    ] as const

    it.each(choices)(
      '%s: sends the choice and lists only the orders that match it',
      async (label, value, param, field, right, wrong) => {
        // A server that sends one order of another status along with the right ones.
        list.mockImplementation((params) => {
          const answer = respond(params)
          return Promise.resolve({
            ...answer,
            items: answer.items.map((item, i) => ({
              ...item,
              [field]: params[param] && i === 0 ? wrong : right,
            })),
          })
        })
        const user = userEvent.setup()
        renderWithProviders(<OrdersPage />)
        await screen.findByText('17002')

        await user.click(screen.getByRole('button', { name: /^filters/i }))
        await user.selectOptions(screen.getByLabelText(label), value)

        await waitFor(() =>
          expect(pageCalls().some(([params]) => params[param] === value)).toBe(true),
        )
        expect(
          await screen.findByText(/did not match the chosen filter/),
        ).toHaveTextContent('1 order on this page')
        expect(screen.getByText('17002')).toBeInTheDocument()
        expect(screen.queryByText('17001')).not.toBeInTheDocument()

        await user.selectOptions(screen.getByLabelText(label), '')
        expect(await screen.findByText('17001')).toBeInTheDocument()
        expect(
          screen.queryByText(/did not match the chosen filter/),
        ).not.toBeInTheDocument()
      },
    )
  })
})
