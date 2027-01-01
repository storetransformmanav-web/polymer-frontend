import { useState } from 'react'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { useIsAdmin } from '../../../hooks/useAccess.ts'
import { AddRoleDialog } from '../components/AddRoleDialog.tsx'
import { RolesSection } from '../components/RolesSection.tsx'
import { HolidaysCard } from '../components/HolidaysCard.tsx'
import { readLeaveTypeSettings } from '../../../lib/api/leave.ts'
import { LeaveTypesCard } from '../components/LeaveTypesCard.tsx'
import { OvertimeCard } from '../components/OvertimeCard.tsx'
import { FixedRulesCard } from '../components/RuleCards.tsx'
import { CARD, CARD_TITLE, MUTED } from '../components/SettingsCard.tsx'
import { useHrSettings } from '../hooks/useHrSettings.ts'

/**
 * HRMS → Settings, for administrators: each role's working days and hours, the year's holidays,
 * the overtime rules and the fixed rules, all from one call. Each role and the overtime rules can be edited.
 */
export function HrSettingsPage() {
  const settings = useHrSettings()
  const { data, error } = settings
  const roles = data?.roles ?? []
  // Adding and deleting roles is for administrators only (the backend enforces it too).
  const isAdmin = useIsAdmin()
  const [addingRole, setAddingRole] = useState(false)
  const [roleAdded, setRoleAdded] = useState<string | null>(null)

  return (
    <div className="relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
      <HeaderRefresh refreshing={settings.isFetching} onRefresh={settings.retry} />

      {/* The design's column, across the full width; its layout follows its own width. */}
      <div className="@container flex w-full shrink-0 flex-col gap-3 text-[13px] leading-[1.45]">
        {/* No visible heading: the top bar already names the page. */}
        <h1 className="sr-only">Working Days &amp; Hours</h1>

        {error && (
          <div
            role="alert"
            className="bg-danger-bg text-danger flex flex-wrap items-center gap-3 px-4 py-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={settings.retry}
              className="cursor-pointer border-none bg-transparent p-0 font-semibold text-inherit underline"
            >
              Try again
            </button>
          </div>
        )}

        {settings.isPending ? (
          <Skeleton />
        ) : !data ? null : !data.ready ? (
          <div className={`${CARD} px-4 py-16 text-center`}>
            <h2 className={CARD_TITLE}>Settings not set up yet</h2>
            {data.message && <p className={`${MUTED} mt-1.5 mb-0`}>{data.message}</p>}
          </div>
        ) : (
          <>
            <h2 className="sr-only">Working days and hours</h2>
            <RolesSection
              roles={roles}
              isAdmin={isAdmin}
              message={roleAdded}
              onAddRole={() => {
                setRoleAdded(null)
                setAddingRole(true)
              }}
              onMessage={setRoleAdded}
            />

            {/* As in the design: leave types beside holidays, then overtime beside the fixed rules. */}
            <div className="grid items-stretch gap-3 @[64rem]:grid-cols-2">
              <LeaveTypesCard
                fromSettings={
                  data.leave_types ? readLeaveTypeSettings(data.leave_types) : undefined
                }
              />
              <HolidaysCard
                holidays={data.holidays}
                year={settings.year}
                loading={settings.isShowingPrevious && !error}
                onYear={settings.setYear}
              />
            </div>
            <div className="grid items-stretch gap-3 @[64rem]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <OvertimeCard general={data.general} />
              <FixedRulesCard fixed={data.fixed} />
            </div>
          </>
        )}
      </div>
      {isAdmin && addingRole && (
        <AddRoleDialog
          onClose={() => setAddingRole(false)}
          onAdded={(message, name) => {
            setAddingRole(false)
            setRoleAdded(message || `The role “${name}” was added.`)
          }}
        />
      )}
    </div>
  )
}

function Skeleton() {
  const block = 'bg-bg border-border-strong animate-pulse border'
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading settings…</span>
      <div className={`${block} h-72`} />
      <div className={`${block} h-80`} />
    </div>
  )
}
