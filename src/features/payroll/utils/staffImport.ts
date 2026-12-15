import type { StaffExistingMode } from '../../../lib/api/staffImport.ts'

/** The biggest staff file the window accepts. */
export const STAFF_FILE_MAX_BYTES = 25 * 1024 * 1024

/** The three ways to treat a person already in the CRM — the API's own values and wording. */
export const EXISTING_MODES: { value: StaffExistingMode; label: string; hint: string }[] =
  [
    {
      value: 'fill_empty',
      label: 'Only fill empty fields',
      hint: 'Existing values are kept; only blank fields are filled from the file.',
    },
    {
      value: 'overwrite',
      label: 'Overwrite existing values',
      hint: 'The file wins: existing values are replaced.',
    },
    {
      value: 'skip',
      label: 'Skip existing people',
      hint: 'People already in the CRM are left alone.',
    },
  ]

/** Why a chosen file can't be used (null when it can). */
export function checkStaffFile(file: File): string | null {
  if (!/\.csv$/i.test(file.name)) return 'Choose a CSV file (.csv).'
  if (file.size === 0) return 'That file is empty.'
  if (file.size > STAFF_FILE_MAX_BYTES) return 'That file is over 25 MB.'
  return null
}

export const SAMPLE_STAFF_FILENAME = 'employees_import_sample.csv'

/** A two-row example with the API's column names (Role and Position are left for the person to fill in). */
export function buildSampleStaffCsv(): string {
  return [
    'FirstName,LastName,Email,Phone,Role,Position',
    'Alex,Example,alex.example@example.com,07123 456789,,',
    'Sam,Sample,sam.sample@example.com,,,',
    '',
  ].join('\r\n')
}
