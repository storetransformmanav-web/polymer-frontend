import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { readStaffImport } from '../../../lib/api/staffImport.ts'
import { StaffImportReportView } from './StaffImportReport.tsx'

const row = (name: string, action: string, fields: string[] = []) => ({
  name,
  action,
  fields,
  email: 'test@example.com',
})

describe('the staff import report', () => {
  it('says in plain words what a check would do', () => {
    const { report } = readStaffImport({
      report: {
        file_rows: 2,
        updated: 1,
        unchanged: 1,
        rows: [row('Same Person', 'unchanged'), row('New Phone', 'update', ['phone'])],
        unused_columns: ['MonStart (from the role)', 'MonEnd (from the role)'],
        note: 'Nothing has been saved yet: this was only a check.',
      },
    })
    render(<StaffImportReportView report={report} done={false} message="Checked" />)

    expect(
      screen.getByText('If you import, 1 person will be added or updated.'),
    ).toBeInTheDocument()
    const people = screen.getAllByRole('listitem')
    expect(people[0]).toHaveTextContent('New Phone')
    expect(people[0]).toHaveTextContent('Will be updated')
    expect(people[0]).toHaveTextContent('Details that will be saved:Phone')
    expect(people[1]).toHaveTextContent('No change')
    expect(screen.getByText('MonStart, MonEnd')).toBeInTheDocument()
    expect(screen.queryByText(/this was only a check\.$/)).not.toBeInTheDocument()
  })

  it('says when nothing will change', () => {
    const { report } = readStaffImport({ report: { file_rows: 4, unchanged: 4 } })
    render(<StaffImportReportView report={report} done={false} message="" />)

    expect(
      screen.getByText('Nothing will change if you import this file.'),
    ).toBeInTheDocument()
  })

  it('shows each row warning, and Store among the fields when a store is given', () => {
    const warning =
      'No store given: please add one for this Office user on the Users screen'
    const { report } = readStaffImport({
      report: {
        file_rows: 2,
        created: 2,
        rows: [
          { ...row('No Store', 'create', ['email']), warnings: [warning] },
          {
            ...row('With Store', 'create', ['email', 'store']),
            warnings: [{ message: 'Check the phone' }],
          },
        ],
      },
    })
    render(<StaffImportReportView report={report} done={false} message="" />)

    const people = screen.getAllByRole('listitem')
    expect(people[0]).toHaveTextContent(warning)
    expect(people[1]).toHaveTextContent('Details that will be saved:EmailStore')
    expect(people[1]).toHaveTextContent('Check the phone')
  })
})
