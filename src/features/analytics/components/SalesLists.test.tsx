import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  SalesOverview,
  SalesOverviewParams,
} from '../../../lib/api/salesOverview.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { SalesLists } from './SalesLists.tsx'

const STORAGE_KEY = 'polymer-crm:analytics-card-order'

const product = (id: string, title: string) => ({
  id,
  title,
  status: 'ACTIVE',
  total_inventory: 5,
  units_sold: 3,
  orders: 2,
  revenue: 40,
  last_sold_on: '2026-12-01',
})

const OVERVIEW = {
  period: { date_from: '2026-11-02', date_to: '2026-12-01' },
  currency: 'GBP',
  levels: { top: 1, good: 0, low: 1, none: 1, none_active: 1, out_of_stock: 1 },
  top_products: [product('p-top', 'Top Box')],
  low_products: [product('p-low', 'Low Bag')],
  unsold_products: [product('p-none', 'Idle Cup')],
  out_of_stock_products: [{ ...product('p-out', 'Gone Lid'), total_inventory: 0 }],
  sections: [],
  orders_filter: null,
  trend: [],
} as unknown as SalesOverview

const PARAMS: SalesOverviewParams = { group_by: 'auto', top: 10 }
const DEFAULT = ['Top sellers', 'Out of stock', 'Active, not selling', 'Low sellers']

function renderLists(handlers = { onShowOrders: vi.fn(), onShowProduct: vi.fn() }) {
  const view = renderWithProviders(
    <SalesLists overview={OVERVIEW} params={PARAMS} {...handlers} />,
  )
  return { ...view, ...handlers }
}

const group = () => screen.getByRole('group', { name: 'Product lists' })
/** The cards from first to last, by their headings' names. */
const order = () =>
  [...group().children]
    .filter((child) => child.hasAttribute('data-card-key'))
    .map((child) => child.querySelector('section')?.getAttribute('aria-label'))
const cardOf = (title: string) =>
  group().querySelector<HTMLElement>(
    `[data-card-key]:has(section[aria-label="${title}"])`,
  )!
const grip = (title: string) =>
  screen.getByRole('button', { name: `Move the ${title} card` })

describe('the four product cards', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('are four independent cards, in the answer’s order, two to a row where both tables fit', () => {
    renderLists()
    expect(order()).toEqual(DEFAULT)
    // One column below a medium width, two from it: a 2 × 2 grid for the four cards.
    expect(group().className).toContain('grid-cols-1')
    expect(group().className).toContain('@[89rem]:grid-cols-2')
    // No tabs any more.
    expect(screen.queryByRole('tablist')).toBeNull()
    // Each card has its own heading, rows and grip.
    expect(within(cardOf('Top sellers')).getByText('Top Box')).toBeInTheDocument()
    expect(within(cardOf('Out of stock')).getByText('Gone Lid')).toBeInTheDocument()
    expect(
      within(cardOf('Active, not selling')).getByText('Idle Cup'),
    ).toBeInTheDocument()
    expect(within(cardOf('Low sellers')).getByText('Low Bag')).toBeInTheDocument()
    for (const title of DEFAULT) expect(grip(title)).toBeInTheDocument()
  })

  it('keep their content working after a move: a name and an order count still open in place', async () => {
    const user = userEvent.setup()
    const { onShowOrders, onShowProduct } = renderLists()

    grip('Top sellers').focus()
    await user.keyboard('{ArrowDown}')
    expect(order()[0]).toBe('Out of stock')

    await user.click(
      within(cardOf('Top sellers')).getByRole('button', { name: 'Top Box' }),
    )
    expect(onShowProduct).toHaveBeenCalledWith('p-top')
    await user.click(within(cardOf('Top sellers')).getByRole('button', { name: '2' }))
    expect(onShowOrders).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'p-top', title: 'Top Box', cancelled: false }),
    )
  })

  it('move with the arrow keys, keep the focus on the grip and say where the card went', async () => {
    const user = userEvent.setup()
    renderLists()

    grip('Top sellers').focus()
    await user.keyboard('{ArrowDown}')
    expect(order()).toEqual([
      'Out of stock',
      'Top sellers',
      'Active, not selling',
      'Low sellers',
    ])
    expect(grip('Top sellers')).toHaveFocus()
    expect(screen.getByText('Top sellers moved to place 2 of 4.')).toBeInTheDocument()

    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(order()).toEqual([
      'Out of stock',
      'Active, not selling',
      'Low sellers',
      'Top sellers',
    ])

    // Past the last place nothing moves; Up and Left go back.
    await user.keyboard('{ArrowDown}')
    expect(order()[3]).toBe('Top sellers')
    await user.keyboard('{ArrowUp}')
    expect(order()[2]).toBe('Top sellers')
  })

  it('move by dragging the grip onto another card (mouse, finger or pen)', () => {
    renderLists()
    const under = vi.fn(() => cardOf('Low sellers'))
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: under,
    })

    const handle = grip('Top sellers')
    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: 'mouse', button: 0 })
    // While it is held, the card it is dragged from is marked, and so is the one it is over.
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 400, clientY: 500 })
    expect(cardOf('Top sellers').className).toContain('opacity-50')
    expect(cardOf('Low sellers').className).toContain('ring-2')
    fireEvent.pointerUp(handle, { pointerId: 1 })

    expect(order()).toEqual([
      'Out of stock',
      'Active, not selling',
      'Low sellers',
      'Top sellers',
    ])
    // Nothing stays marked afterwards.
    expect(cardOf('Top sellers').className).not.toContain('opacity-50')
    expect(cardOf('Low sellers').className).not.toContain('ring-2')
    delete (document as { elementFromPoint?: unknown }).elementFromPoint
  })

  it('leave the order alone when a drag ends on its own card or is cancelled', () => {
    renderLists()
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => cardOf('Top sellers'),
    })
    const handle = grip('Top sellers')

    fireEvent.pointerDown(handle, { pointerId: 1, pointerType: 'touch' })
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 1, clientY: 1 })
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect(order()).toEqual(DEFAULT)

    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => cardOf('Low sellers'),
    })
    fireEvent.pointerDown(handle, { pointerId: 2, pointerType: 'touch' })
    fireEvent.pointerMove(handle, { pointerId: 2, clientX: 1, clientY: 1 })
    fireEvent.pointerCancel(handle, { pointerId: 2 })
    fireEvent.pointerUp(handle, { pointerId: 2 })
    expect(order()).toEqual(DEFAULT)
    delete (document as { elementFromPoint?: unknown }).elementFromPoint
  })

  it('remember the new places on this browser', async () => {
    const user = userEvent.setup()
    const first = renderLists()
    grip('Low sellers').focus()
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(order()).toEqual([
      'Low sellers',
      'Top sellers',
      'Out of stock',
      'Active, not selling',
    ])
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      'low_products',
      'top_products',
      'out_of_stock_products',
      'unsold_products',
    ])
    first.unmount()

    renderLists()
    expect(order()[0]).toBe('Low sellers')
  })

  it('ignore a damaged saved order', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json')
    const damaged = renderLists()
    expect(order()).toEqual(DEFAULT)
    damaged.unmount()

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(['nope', 'low_products', 7]))
    renderLists()
    expect(order()[0]).toBe('Low sellers')
  })
})

describe('searching a product list', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  const box = (title: string) =>
    screen.getByRole('searchbox', { name: `Search ${title}` })
  const names = (title: string) =>
    [...cardOf(title).querySelectorAll('tbody tr td:first-child button')].map(
      (button) => button.textContent,
    )

  const longer = () =>
    vi.spyOn(api.products, 'salesOverview').mockResolvedValue({
      ...OVERVIEW,
      top_products: [product('p-top', 'Top Box'), product('p-far', 'Faraway Red Jar')],
    } as unknown as SalesOverview)

  it('has a box on each card and asks for nothing until something is typed', () => {
    const request = longer()
    renderLists()
    for (const title of DEFAULT) expect(box(title)).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
  })

  it('finds a product beyond the rows on screen, in that card only, and clears back', async () => {
    const user = userEvent.setup()
    const request = longer()
    renderLists()

    await user.type(box('Top sellers'), 'jar red')
    expect(
      await within(cardOf('Top sellers')).findByTitle('Faraway Red Jar'),
    ).toBeVisible()
    expect(names('Top sellers')).toEqual(['Faraway Red Jar'])
    expect(names('Low sellers')).toEqual(['Low Bag'])
    expect(request).toHaveBeenCalledTimes(1)

    await user.clear(box('Top sellers'))
    expect(names('Top sellers')).toEqual(['Top Box'])
  })

  it('says so when nothing matches, and Escape clears the box', async () => {
    const user = userEvent.setup()
    longer()
    renderLists()

    await user.type(box('Top sellers'), 'zzz')
    expect(
      await within(cardOf('Top sellers')).findByText('No products match “zzz”.'),
    ).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(box('Top sellers')).toHaveValue('')
    expect(names('Top sellers')).toEqual(['Top Box'])
  })
})
