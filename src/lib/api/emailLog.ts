import { z } from 'zod'

/**
 * HRMS → Email management → Email log: `GET /email-log`, `GET /email-log/types` and
 * `GET /email-log/{id}`. Addresses come masked from the backend; the HTML of an email is only ever
 * shown in a sandboxed frame.
 */

const sentBySchema = z
  .object({
    id: z.string().nullish(),
    full_name: z.string().nullish(),
    email: z.string().nullish(),
  })
  .nullish()

export const emailLogItemSchema = z.object({
  id: z.union([z.number(), z.string()]),
  sent_at: z.string().nullish(),
  kind: z.string().nullish(),
  kind_label: z.string().nullish(),
  subject: z.string().nullish(),
  from_email: z.string().nullish(),
  to_email: z.string().nullish(),
  to_name: z.string().nullish(),
  sent_by: sentBySchema,
  sent_by_label: z.string().nullish(),
  status: z.string().nullish(),
  error: z.string().nullish(),
  preview: z.string().nullish(),
  attachments: z.array(z.unknown()).nullish(),
  has_copy: z.boolean().nullish(),
})
export type EmailLogItem = z.infer<typeof emailLogItemSchema>

const countsSchema = z
  .object({
    all: z.number().nullish(),
    sent: z.number().nullish(),
    failed: z.number().nullish(),
  })
  .nullish()

export const emailLogListSchema = z.object({
  items: z.array(emailLogItemSchema).default([]),
  counts: countsSchema,
  page: z.number().default(1),
  page_size: z.number().default(25),
  total: z.number().default(0),
  total_pages: z.number().default(1),
  has_next: z.boolean().nullish(),
})
export type EmailLogList = z.infer<typeof emailLogListSchema>

export const emailLogTypesSchema = z.object({
  items: z.array(z.object({ key: z.string(), label: z.string() })).default([]),
})
export type EmailLogType = z.infer<typeof emailLogTypesSchema>['items'][number]

export const emailLogDetailSchema = z.object({
  email: emailLogItemSchema.extend({
    html: z.string().nullish(),
    html_note: z.string().nullish(),
  }),
})
export type EmailLogDetail = z.infer<typeof emailLogDetailSchema>['email']

export interface EmailLogParams {
  status?: 'sent' | 'failed'
  kind?: string
  search?: string
  /** A user's id, or `automatic`. */
  sent_by?: string
  /** `YYYY-MM-DD` — a whole UK day. */
  from?: string
  to?: string
  page?: number
  /** 1–100. */
  page_size?: number
}

/** The name of an attachment, whatever shape the backend gives it. */
export function attachmentName(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const key of ['file_name', 'filename', 'name']) {
      if (typeof record[key] === 'string') return record[key]
    }
  }
  return 'Attachment'
}
