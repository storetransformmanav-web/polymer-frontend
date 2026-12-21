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

/**
 * The demo file behind **Download sample CSV**: four made-up people with every column the import
 * takes (example.com addresses, not real staff). Importing it unchanged creates them.
 */
export function buildSampleStaffCsv(): string {
  return [
    'FirstName,LastName,Email,Phone,Role,Position,Department,Manager,JoiningDate,BirthDate,SalaryType,Salary,HourlyRate,TaxCode,NINumber,NICategory,AddressLine1,AddressLine2,City,Postcode,EmergencyContactName,EmergencyContactNumber,HomeContactName,HomeContactNumber,LicenceNumber,PIN,ShiftStart,LateGraceMinutes,MonStart,MonEnd,TueStart,TueEnd,WedStart,WedEnd,ThuStart,ThuEnd,FriStart,FriEnd,SatStart,SatEnd,SunStart,SunEnd',
    'Olivia,Demo,olivia.demo@example.com,07700 900101,Office,Office Manager,Office,,15/01/2026,23/04/1988,annual,36000,,1257L,AB123456C,A,12 Sample Street,Flat 3,London,SW1A 1AA,James Demo,07700 900201,Helen Demo,020 7946 0101,,4821,09:00,5,09:00,17:30,09:00,17:30,09:00,17:30,09:00,17:30,09:00,17:30,,,,',
    'Daniel,Sample,daniel.sample@example.com,07700 900102,Driver,Delivery Driver,Drivers,Olivia Demo,20/02/2026,14/09/1992,hourly,,13.50,1257L,CE234567A,A,45 Example Road,,Hayes,UB3 1AB,Laura Sample,07700 900202,Peter Sample,020 7946 0102,SAMPL909142D99GA,7364,07:00,10,07:00,16:00,07:00,16:00,07:00,16:00,07:00,16:00,07:00,16:00,07:00,16:00,,',
    'Priya,Example,priya.example@example.com,07700 900103,Warehouse Staff,Warehouse Associate,Warehouse,olivia.demo@example.com,16/03/2026,30/11/1995,monthly,2200,,1257L,GH345678B,A,8 Trial Avenue,,Slough,SL1 1AA,Ravi Example,07700 900203,Meera Example,020 7946 0103,,5917,08:00,5,08:00,16:30,08:00,16:30,08:00,16:30,08:00,16:30,08:00,16:30,,,,',
    'Thomas,Tester,thomas.tester@example.com,07700 900104,Warehouse Staff,Warehouse Operative (part time),Warehouse,Olivia Demo,27/04/2026,18/06/2001,hourly,,12.75,1257L,JK456789D,A,21 Practice Lane,,Uxbridge,UB8 1AA,Susan Tester,07700 900204,Mark Tester,020 7946 0104,,2658,10:00,5,10:00,15:00,,,10:00,15:00,,,10:00,15:00,,,,',
    '',
  ].join('\r\n')
}
