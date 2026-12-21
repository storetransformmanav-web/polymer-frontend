import { PayrollEmployeePage } from './PayrollEmployeePage.tsx'

const noName = () => {}

/**
 * HRMS → My Payslips: the signed-in employee's own pay, read only. The API takes `me` in place of the
 * employee and refuses anyone else.
 */
export function MyPayPage() {
  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <PayrollEmployeePage employeeRef="me" onName={noName} own />
    </div>
  )
}
