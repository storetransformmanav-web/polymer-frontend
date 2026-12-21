import { z } from 'zod'
import { firstPersonName } from '../personName.ts'

/**
 * The salary part of an employee's record (`GET /hr/employees/{ref}`): the salary in effect today,
 * the planned one and the history. Every word is the backend's. Read leniently, so a missing or
 * differently shaped value leaves a blank and never breaks the page.
 */

const word = z
  .string()
  .nullish()
  .transform((value) => value || null)
  .catch(null)

const amount = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((value) => {
    if (value === null || value === undefined || value === '') return null
    const number = Number(value)
    return Number.isFinite(number) ? number : null
  })
  .catch(null)

const changeSchema = z
  .object({
    starts_on: word,
    salary: amount,
    amount,
    salary_type: word,
    salary_text: word,
    change_text: word,
    reason: word,
    changed_by: z.unknown().optional(),
    changed_by_name: z.unknown().optional(),
    changed_at: word,
    status: word,
  })
  // The history names the figure `amount`, the edit form `salary`; either is read.
  .transform(({ changed_by, changed_by_name, amount: paid, ...change }) => ({
    ...change,
    salary: change.salary ?? paid,
    changedBy: firstPersonName(changed_by_name, changed_by),
  }))

const recordSchema = z.object({
  salary: amount,
  salary_type: word,
  salary_text: word,
  next_salary: changeSchema.nullish().catch(null),
  salary_history: z.array(changeSchema).nullish().catch(null),
})

const updateSchema = z.object({
  updated_at: word,
  updated_by: z.unknown().optional(),
  updated_by_name: z.unknown().optional(),
})

export type SalaryChange = z.infer<typeof changeSchema>

export interface SalaryRecord {
  salary: number | null
  salaryType: string | null
  salaryText: string | null
  next: SalaryChange | null
  /** Newest first, as the backend sends it. */
  history: SalaryChange[]
  /** When the employee's record last changed, and who by, when the backend says. */
  updatedAt: string | null
  updatedBy: string | null
}

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

/** The record may come bare or wrapped in `employee` / `result`. */
export function readSalaryRecord(data: unknown): SalaryRecord {
  const top = object(data)
  const result = object(top.result)
  const places = [
    object(top.employee),
    object(result.employee),
    object(object(top.employee).employee),
    result,
    top,
  ]
  const keys = ['salary_history', 'next_salary', 'salary_text', 'salary']
  const found = places.find((place) => keys.some((key) => key in place)) ?? {}
  const record = recordSchema.parse(found)
  const update = updateSchema.parse(places.find((place) => 'updated_at' in place) ?? {})
  return {
    salary: record.salary,
    salaryType: record.salary_type,
    salaryText: record.salary_text,
    next: record.next_salary ?? null,
    history: record.salary_history ?? [],
    updatedAt: update.updated_at,
    updatedBy: firstPersonName(update.updated_by_name, update.updated_by) || null,
  }
}
