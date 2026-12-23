import { z } from 'zod'

/**
 * HRMS → Settings → Holidays → **Import**: `POST /hr/holidays/import` (multipart `file`,
 * `dry_run`, `existing`). The same file is sent twice: with `dry_run=true` nothing is saved and
 * `items` says what each row would do; with `dry_run=false` it is imported. Every word shown comes
 * from the answer, read leniently (a missing value is empty).
 */

export interface HolidayImportOptions {
  dryRun: boolean
  /** Rename the holidays that are already on a date in the file. */
  overwrite: boolean
  /** Email all staff about the holidays (`notify_staff`); left out, the API's default is true. */
  notifyStaff?: boolean
}

export function buildHolidayImportForm(
  file: File,
  options: HolidayImportOptions,
): FormData {
  const form = new FormData()
  form.append('file', file, file.name)
  form.append('dry_run', String(options.dryRun))
  if (options.overwrite) form.append('existing', 'overwrite')
  if (options.notifyStaff !== undefined)
    form.append('notify_staff', String(options.notifyStaff))
  return form
}

const word = z
  .string()
  .nullish()
  .transform((value) => value ?? '')

const itemSchema = z.object({
  date: word,
  weekday: word,
  name: word,
  action: word,
  message: word,
})

const listSchema = z.array(itemSchema).nullish()
const holderSchema = z.object({ items: listSchema }).nullish().catch(null)

const answerSchema = z.object({
  message: word,
  items: listSchema,
  result: holderSchema,
  report: holderSchema,
})

export type HolidayImportRow = z.infer<typeof itemSchema>

export interface HolidayImportAnswer {
  message: string
  items: HolidayImportRow[]
}

/** The answer of either call; the rows may sit at the top or inside `result` / `report`. */
export function readHolidayImport(data: unknown): HolidayImportAnswer {
  const parsed = answerSchema.parse(data)
  return {
    message: parsed.message.trim(),
    items: parsed.items ?? parsed.result?.items ?? parsed.report?.items ?? [],
  }
}
