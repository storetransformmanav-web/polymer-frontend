import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  Supplier,
  SupplierListParams,
  SupplierUpdateBody,
} from '../../../lib/api/suppliers.ts'

/**
 * The suppliers for the picker of the Suppliers & costs tab (`GET /suppliers`, most used first). Plain
 * server data, so TanStack Query; asked for only when the tab is opened. The backend searches, pages and
 * orders — the app never re-sorts.
 */
export function useSupplierList(shop: string | undefined) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const params: SupplierListParams = {
    page,
    page_size: pageSize,
    ...(search ? { search } : {}),
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: ['suppliers', params],
    queryFn: () => api.suppliers.list(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return {
    data: query.data ?? null,
    items: query.data?.items ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    search,
    setSearch: (value: string) => {
      setSearch(value)
      setPage(1)
    },
    page,
    setPage,
    pageSize,
    setPageSize: (size: number) => {
      setPageSize(size)
      setPage(1)
    },
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** One supplier by its code, for the card of a variant (the list's own search finds it by code). */
export function useSupplierByCode(code: string, shop: string | undefined) {
  const params: SupplierListParams = {
    search: code,
    page: 1,
    page_size: 10,
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: ['suppliers', 'by-code', params],
    queryFn: () => api.suppliers.list(params),
    enabled: code !== '',
    staleTime: 30_000,
  })
  const supplier: Supplier | null =
    query.data?.items.find((item) => item.code.toLowerCase() === code.toLowerCase()) ??
    null
  return { supplier, isPending: query.isPending && code !== '' }
}

/**
 * Adds or changes a supplier (`PUT /suppliers/{code}`). Never retried. A supplier is shown on every
 * product of that supplier, so the suppliers and every product's purchasing are read again.
 */
export function useSaveSupplier(shop: string | undefined) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: { code: string; body: SupplierUpdateBody }) =>
      api.suppliers.save(request.code, request.body, shop),
    retry: false,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['suppliers'] }),
        queryClient.invalidateQueries({ queryKey: ['product-operations'] }),
      ]),
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
