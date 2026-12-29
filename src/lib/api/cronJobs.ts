import { z } from 'zod'

/**
 * Cron jobs: `GET /cron-jobs` (every scheduled job with its health) and `GET /cron-jobs/{key}` (one
 * job and the log of its calls). Read leniently — a field the backend leaves out is empty, never an
 * error. Every word (labels, messages, reasons) is the backend's.
 */

export const CRON_HEALTHS = [
  'working',
  'late',
  'failing',
  'switched_off',
  'never_run',
] as const
export type CronHealth = (typeof CRON_HEALTHS)[number]

export const CRON_RUN_STATUSES = ['done', 'partial', 'skipped', 'failed'] as const
export type CronRunStatus = (typeof CRON_RUN_STATUSES)[number]

const text = z.string().nullish()

const entrySchema = z.object({ path: text, schedule: text })

const sevenDaysSchema = z
  .object({
    runs: z.number().nullish(),
    done: z.number().nullish(),
    partial: z.number().nullish(),
    skipped: z.number().nullish(),
    failed: z.number().nullish(),
  })
  .nullish()

export const cronJobSchema = z.object({
  key: z.string(),
  label: text,
  group: text,
  what: text,
  when: text,
  every_hours: z.number().nullish(),
  entries: z.array(entrySchema).nullish(),
  switched_on: z.boolean().nullish(),
  off_reasons: z.array(z.string()).nullish(),
  health: text,
  health_label: text,
  next_run_at: text,
  next_run_local: text,
  last_called_at: text,
  last_status: text,
  last_message: text,
  last_run_at: text,
  last_run_status: text,
  /** Not documented beyond "a list": read by `numberText`. */
  last_run_numbers: z.array(z.unknown()).nullish(),
  last_success_at: text,
  last_7_days: sevenDaysSchema,
})
export type CronJob = z.infer<typeof cronJobSchema>

export const cronJobListSchema = z.object({
  now: text,
  timezone: text,
  cron_password_set: z.boolean().nullish(),
  total_jobs: z.number().nullish(),
  total_entries: z.number().nullish(),
  summary: z
    .object({
      working: z.number().nullish(),
      late: z.number().nullish(),
      failing: z.number().nullish(),
      switched_off: z.number().nullish(),
      never_run: z.number().nullish(),
    })
    .nullish(),
  jobs: z.array(cronJobSchema).default([]),
})
export type CronJobList = z.infer<typeof cronJobListSchema>

export const cronRunSchema = z.object({
  id: z.union([z.number(), z.string()]),
  called_at: text,
  finished_at: text,
  seconds: z.number().nullish(),
  status: text,
  status_label: text,
  message: text,
  numbers: z.array(z.unknown()).nullish(),
  entry: text,
  test: z.boolean().nullish(),
  sync_run_id: text,
})
export type CronRun = z.infer<typeof cronRunSchema>

/** A Shopify sync run (only a Shopify sync job carries them). */
export const cronSyncRunSchema = z
  .object({
    id: z.union([z.number(), z.string()]).nullish(),
    started_at: text,
    seconds: z.number().nullish(),
    status: text,
    started_by: z.unknown().nullish(),
    records_read: z.union([z.number(), z.string()]).nullish(),
    records_written: z.union([z.number(), z.string()]).nullish(),
    note: z.unknown().nullish(),
  })
  .passthrough()
export type CronSyncRun = z.infer<typeof cronSyncRunSchema>

export const cronJobDetailSchema = z.object({
  cron_job: z.object({
    job: cronJobSchema,
    runs: z.array(cronRunSchema).default([]),
    counts: z
      .object({
        all: z.number().nullish(),
        done: z.number().nullish(),
        partial: z.number().nullish(),
        skipped: z.number().nullish(),
        failed: z.number().nullish(),
      })
      .nullish(),
    page: z.number().default(1),
    page_size: z.number().default(25),
    total: z.number().default(0),
    total_pages: z.number().default(1),
    has_next: z.boolean().nullish(),
    sync_runs: z.array(cronSyncRunSchema).nullish(),
  }),
})
export type CronJobDetail = z.infer<typeof cronJobDetailSchema>['cron_job']

/** Query of `GET /cron-jobs/{key}` (empty ones are left out). */
export interface CronJobDetailParams {
  status?: CronRunStatus
  /** Only ever sent as `false` (the API's default is to include them). */
  include_tests?: boolean
  /** A day (`YYYY-MM-DD`, the whole day in UK time) or a time with a zone. */
  from?: string
  to?: string
  page?: number
  /** 1–100. */
  page_size?: number
}
