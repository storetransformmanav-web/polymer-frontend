import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Provider } from 'react-redux'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppStore } from '../../../app/store/store.ts'
import {
  api,
  type CollectionDetail,
  type CollectionProduct,
} from '../../../lib/api/endpoints.ts'
import { useCollectionDetails } from './useCollections.ts'
import { ApiError } from '../../../lib/api/ApiError.ts'

vi.mock('../../../lib/api/endpoints.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../lib/api/endpoints.ts')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      collections: {
        ...actual.api.collections,
        detail: vi.fn(),
        products: vi.fn(),
        reorder: vi.fn(),
      },
    },
  }
})

const product = (id: string, title: string, position: number): CollectionProduct =>
  ({
    id,
    shopify_id: position,
    title,
    handle: id,
    status: 'ACTIVE',
    position,
  }) as CollectionProduct

// The collection's own order: C is first, A second, B third.
const C = product('pc', 'Cake Box', 1)
const A = product('pa', 'Apple Tray', 2)
const B = product('pb', 'Bag', 3)

const collection = {
  id: 'col1',
  title: 'Best Sellers',
  handle: 'best-sellers',
  collection_type: 'custom',
  sort_order: 'MANUAL',
  shop: { key: 'polymer-uk', name: 'Polymer UK' },
  products: [C, A, B],
  products_page: { page: 1, page_size: 36, total: 3, total_pages: 1 },
} as unknown as CollectionDetail

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <Provider store={createAppStore()}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </Provider>
  )
}

describe('dragging a product while the Products tab is sorted by Title', () => {
  afterEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('keeps the dragged order under Title, also after another sort and back again', async () => {
    vi.mocked(api.collections.detail).mockResolvedValue(collection)
    // The backend answers each sort in its own order: by title A–Z, or the collection's order.
    vi.mocked(api.collections.products).mockImplementation(async (_id, params) => ({
      items: params?.sort === 'title' ? [A, B, C] : [C, A, B],
      page: 1,
      page_size: 36,
      total: 3,
      total_pages: 1,
    }))
    vi.mocked(api.collections.reorder).mockResolvedValue({
      message: 'Order saved.',
      collection,
    })
    const titles = () => result.current.products.map((item) => item.title)

    const { result, unmount } = renderHook(
      () => useCollectionDetails('col1', 'polymer-uk'),
      {
        wrapper,
      },
    )
    await waitFor(() => expect(result.current.collection).not.toBeNull())
    act(() => result.current.setTable({ sort: 'title', order: 'asc' }))
    await waitFor(() => expect(titles()).toEqual(['Apple Tray', 'Bag', 'Cake Box']))
    await waitFor(() => expect(result.current.canDrag).toBe(true))

    // Drag Apple Tray (row 0) onto Cake Box (row 2): nothing is sent until the order is saved.
    act(() => {
      result.current.moveProduct(0, 2)
    })
    expect(api.collections.reorder).not.toHaveBeenCalled()
    expect(result.current.pendingMoves).toBe(1)
    let message: string | null = null
    await act(async () => {
      message = await result.current.saveOrder()
    })

    expect(message).toBe('Order saved.')
    // Saved in Shopify as one move: Apple Tray takes Cake Box's place in the collection (1).
    expect(api.collections.reorder).toHaveBeenCalledWith(
      'col1',
      [{ product: 'pa', position: 1 }],
      expect.objectContaining({ page: 1, page_size: 36 }),
    )
    // The sort stays on Title and Apple Tray was inserted at row 3 (Bag and Cake Box shifted up),
    // even once the page has been read again (the backend answers A–Z).
    expect(result.current.table.sort).toBe('title')
    await waitFor(() => expect(result.current.productsFetching).toBe(false))
    expect(titles()).toEqual(['Bag', 'Cake Box', 'Apple Tray'])

    // Another sort, then Title again: the dragged order is still there.
    act(() => result.current.setTable({ sort: 'position', order: 'asc' }))
    await waitFor(() => expect(titles()).not.toEqual(['Bag', 'Cake Box', 'Apple Tray']))
    act(() => result.current.setTable({ sort: 'title', order: 'asc' }))
    await waitFor(() => expect(result.current.productsFetching).toBe(false))
    expect(titles()).toEqual(['Bag', 'Cake Box', 'Apple Tray'])

    // A refresh: the page is opened again from nothing (new cache, new store). Under Title the
    // dragged order comes back from this browser's memory.
    unmount()
    const again = renderHook(() => useCollectionDetails('col1', 'polymer-uk'), {
      wrapper,
    })
    await waitFor(() => expect(again.result.current.collection).not.toBeNull())
    act(() => again.result.current.setTable({ sort: 'title', order: 'asc' }))
    await waitFor(() =>
      expect(again.result.current.products.map((item) => item.title)).toEqual([
        'Bag',
        'Cake Box',
        'Apple Tray',
      ]),
    )
  })
})

describe('several drags, one Save', () => {
  afterEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  const titlesOf = (items: CollectionProduct[]) => items.map((item) => item.title)

  async function dragTwice() {
    vi.mocked(api.collections.detail).mockResolvedValue(collection)
    const hook = renderHook(() => useCollectionDetails('col1', 'polymer-uk'), {
      wrapper,
    })
    await waitFor(() => expect(hook.result.current.canDrag).toBe(true))
    act(() => {
      hook.result.current.moveProduct(2, 0) // Bag to the top
    })
    act(() => {
      hook.result.current.moveProduct(2, 1) // Apple Tray to second
    })
    return hook
  }

  it('sends every move in one request, in the order made', async () => {
    vi.mocked(api.collections.reorder).mockResolvedValue({
      message: 'Order saved.',
      collection,
    })
    const { result } = await dragTwice()
    expect(titlesOf(result.current.products)).toEqual(['Bag', 'Apple Tray', 'Cake Box'])
    expect(result.current.products.map((item) => item.position)).toEqual([1, 2, 3])

    await act(async () => {
      await result.current.saveOrder()
    })
    expect(api.collections.reorder).toHaveBeenCalledExactlyOnceWith(
      'col1',
      [
        { product: 'pb', position: 1 },
        { product: 'pa', position: 2 },
      ],
      expect.anything(),
    )
    expect(result.current.pendingMoves).toBe(0)
  })

  it('keeps the new order after a refusal, and Cancel puts the old one back', async () => {
    vi.mocked(api.collections.reorder).mockRejectedValue(
      new ApiError('Shopify is busy.', { status: 409 }),
    )
    const { result } = await dragTwice()
    await act(async () => {
      await expect(result.current.saveOrder()).rejects.toThrow('Shopify is busy.')
    })
    expect(result.current.pendingMoves).toBe(2)
    act(() => result.current.discardOrder())
    expect(titlesOf(result.current.products)).toEqual(['Cake Box', 'Apple Tray', 'Bag'])
  })
})
