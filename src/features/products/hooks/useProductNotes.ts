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
  NoteCreateBody,
  NoteUpdateBody,
  ProductNoteParams,
} from '../../../lib/api/productNotes.ts'

export const NOTE_PAGE_SIZE = 25

/**
 * The product's internal notes for the Notes tab (`GET /products/{id}/notes`). Plain server data, so
 * TanStack Query; asked for only when the tab is opened. The backend orders them (pinned first, then
 * newest) — the app never re-sorts.
 */
export function useProductNotes(productId: string, shop: string | undefined) {
  const [page, setPage] = useState(1)
  const params: ProductNoteParams = {
    page,
    page_size: NOTE_PAGE_SIZE,
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: ['product-notes', productId, params],
    queryFn: () => api.products.notes(productId, params),
    enabled: productId !== '',
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return {
    data: query.data ?? null,
    items: query.data?.items ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    page,
    setPage,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/**
 * Changes a note's text and / or pins it (`PATCH`). Never retried. Several notes can be changed at once,
 * so the card that asked reads its own busy state from `pendingId`.
 */
export function useUpdateNote(productId: string, shop: string | undefined) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: { id: string; body: NoteUpdateBody }) =>
      api.products.updateNote(productId, request.id, request.body, shop),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product-notes', productId] }),
        queryClient.invalidateQueries({ queryKey: ['product-activity', productId] }),
      ]),
  })
  return {
    update: mutation.mutateAsync,
    pendingId: mutation.isPending ? mutation.variables.id : null,
  }
}

/** Deletes a note (`DELETE`). Never retried. The text stays in the product's activity. */
export function useDeleteNote(productId: string, shop: string | undefined) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (noteId: string) => api.products.deleteNote(productId, noteId, shop),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product-notes', productId] }),
        queryClient.invalidateQueries({ queryKey: ['product-activity', productId] }),
      ]),
  })
  return {
    remove: mutation.mutateAsync,
    isRemoving: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/** Adds a note (`POST`). Never retried: a repeat would add it twice. */
export function useAddNote(productId: string, shop: string | undefined) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body: NoteCreateBody) => api.products.addNote(productId, body, shop),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product-notes', productId] }),
        queryClient.invalidateQueries({ queryKey: ['product-activity', productId] }),
      ]),
  })
  return {
    add: mutation.mutateAsync,
    isAdding: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
