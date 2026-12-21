import { z } from 'zod'

/**
 * HRMS → Payroll → **Import**: `POST /hr/import/employees` (multipart `file`, `dry_run`,
 * `existing`, `store`, `send_welcome`). The same file is sent twice: with `dry_run=true` nothing is
 * saved and the answer says what each row would do; with `dry_run=false` it is imported. Every word
 * and figure shown comes from the answer, which is read leniently (a missing number is 0, a missing
 * word is empty) so a differently spelt field can't blank the screen.
 */

/** How a person already in the CRM (same email) is handled — the API's own three values. */
export const STAFF_EXISTING_MODES = ['fill_empty', 'overwrite', 'skip'] as const
export type StaffExistingMode = (typeof STAFF_EXISTING_MODES)[number]

export interface StaffImportOptions {
  dryRun: boolean
  existing: StaffExistingMode
  /** A store key, or '' to leave it out (the backend then uses the only store, if there is one). */
  store: string
  sendWelcome: boolean
}

/** The multipart form the API takes. */
export function buildStaffImportForm(file: File, options: StaffImportOptions): FormData {
  const form = new FormData()
  form.append('file', file, file.name)
  form.append('dry_run', String(options.dryRun))
  form.append('existing', options.existing)
  if (options.store.trim()) form.append('store', options.store.trim())
  form.append('send_welcome', String(options.sendWelcome))
  return form
}

const num = z
  .number()
  .nullish()
  .transform((value) => value ?? 0)
const word = z
  .string()
  .nullish()
  .transform((value) => value ?? '')
const words = z
  .array(z.unknown())
  .nullish()
  .transform((list) =>
    (list ?? []).filter((item): item is string => typeof item === 'string'),
  )

/** Row warnings: text, or an object carrying its text as `message`. */
const notes = z
  .array(z.unknown())
  .nullish()
  .transform((list) =>
    (list ?? []).flatMap((item) => {
      if (typeof item === 'string') return item.trim() ? [item] : []
      if (item && typeof item === 'object' && 'message' in item) {
        const message = (item as { message: unknown }).message
        return typeof message === 'string' && message.trim() ? [message] : []
      }
      return []
    }),
  )

const rowSchema = z.object({
  row: num,
  name: word,
  email: word,
  position: word,
  role: word,
  action: word,
  employee_code: word,
  fields: words,
  warnings: notes,
  reason: word,
})

const reportSchema = z.object({
  dry_run: z
    .boolean()
    .nullish()
    .transform((value) => value ?? true),
  file_rows: num,
  created: num,
  updated: num,
  unchanged: num,
  skipped: num,
  errors: num,
  welcome_emails: num,
  unused_columns: words,
  skipped_people: words,
  rows: z
    .array(rowSchema)
    .nullish()
    .transform((list) => list ?? []),
  note: word,
})

const answerSchema = z.object({
  message: word,
  report: reportSchema.nullish(),
})

export type StaffImportRow = z.infer<typeof rowSchema>
export type StaffImportReport = z.infer<typeof reportSchema>

export interface StaffImportAnswer {
  message: string
  report: StaffImportReport
}

const EMPTY_REPORT: StaffImportReport = reportSchema.parse({})

/** The answer of either call (the check or the import). */
export function readStaffImport(data: unknown): StaffImportAnswer {
  const parsed = answerSchema.parse(data)
  return { message: parsed.message.trim(), report: parsed.report ?? EMPTY_REPORT }
}
