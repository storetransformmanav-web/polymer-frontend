import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HolidaysCard } from '../components/HolidaysCard.tsx'
import { LeaveTypesCard } from '../components/LeaveTypesCard.tsx'
import { RoleCard } from '../components/RoleCard.tsx'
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

  return (
    <div className="relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
      <HeaderRefresh refreshing={settings.isFetching} onRefresh={settings.retry} />

      {/* The design's column, across the full width; its layout follows its own width. */}
      <div className="@container flex w-full shrink-0 flex-col gap-4 text-[13px] leading-[1.45]">
        <header className="min-w-0">
          <h1 className="text-text m-0 text-[22px] leading-tight font-bold">
            Working Days &amp; Hours
          </h1>
          <p className={`${MUTED} m-0 mt-1 text-[13px]`}>
            Configure working days, hours and rules for each team or role.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="bg-danger-bg text-danger flex flex-wrap items-center gap-3 rounded-lg px-4 py-3"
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
            <h2 className={CARD_TITLE}>Working days and hours</h2>
            {roles.length === 0 ? (
              <p className={`${CARD} ${MUTED} m-0 px-4 py-8 text-center`}>
                No roles to show.
              </p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-3">
                {roles.map((role) => (
                  <RoleCard key={role.role} role={role} />
                ))}
              </div>
            )}

            <div className="grid gap-4 @[56rem]:grid-cols-[minmax(0,1fr)_340px]">
              {/* Leave types and holidays on the left; the rules beside them, as in the design. */}
              <div className="flex min-w-0 flex-col gap-4">
                <LeaveTypesCard />
                <HolidaysCard
                  holidays={data.holidays}
                  year={settings.year}
                  loading={settings.isShowingPrevious && !error}
                  onYear={settings.setYear}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-4">
                <OvertimeCard general={data.general} />
                <FixedRulesCard fixed={data.fixed} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Skeleton() {
  const block = 'bg-bg border-border-strong animate-pulse rounded-[14px] border'
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading settings…</span>
      <div className={`${block} h-72`} />
      <div className={`${block} h-80`} />
    </div>
  )
}
