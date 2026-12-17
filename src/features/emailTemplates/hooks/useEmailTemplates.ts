import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api } from '../../../lib/api/endpoints.ts'
import type { EmailTemplateBody } from '../../../lib/api/emailTemplates.ts'

const KEY = ['email-templates']

export function useEmailTemplates() {
  return useQuery({
    queryKey: [...KEY, 'list'],
    queryFn: () => api.emailTemplates.list(),
    staleTime: 30_000,
  })
}

export function useEmailTemplate(key: string) {
  return useQuery({
    queryKey: [...KEY, 'item', key],
    queryFn: () => api.emailTemplates.detail(key),
    staleTime: 30_000,
  })
}

/**
 * The preview of one email with `body`. A `POST` that saves and sends nothing, so it is a query:
 * the same text is asked for once.
 */
export function useEmailPreview(key: string, body: EmailTemplateBody, keepMs = 0) {
  return useQuery({
    queryKey: ['email-preview', key, body],
    queryFn: () => api.emailTemplates.preview(key, body),
    staleTime: Infinity,
    // The last preview stays on screen while the next one is made.
    placeholderData: keepPreviousData,
    gcTime: keepMs,
    retry: false,
  })
}

export type EmailWrite =
  | { kind: 'update'; key: string; body: EmailTemplateBody }
  | { kind: 'reset'; key: string }
  | { kind: 'test'; key: string }

/** Save, switch, reset and test. Never retried; a change re-reads the templates before it ends. */
export function useEmailWrite() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (write: EmailWrite) => {
      if (write.kind === 'update') {
        return api.emailTemplates.update(write.key, write.body)
      }
      return api.emailTemplates[write.kind](write.key)
    },
    onSuccess: async (_answer, write) => {
      if (write.kind === 'test') return
      await client.invalidateQueries({ queryKey: KEY })
      void client.invalidateQueries({ queryKey: ['email-preview', write.key] })
    },
  })
}
