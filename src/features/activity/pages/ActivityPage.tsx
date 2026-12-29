import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { ActivityList } from '../components/ActivityList.tsx'
import { ActivityToolbar } from '../components/ActivityToolbar.tsx'
import { useActivity } from '../hooks/useActivity.ts'
import { useActivityFilterOptions } from '../hooks/useActivityFilterOptions.ts'

const LIST_PATH = '/activity'

/**
 * Activity Management: the CRM's audit log — who did what, when and from
 * where — with search, user/role/date filters and paging.
 * Data comes from TanStack Query (see useActivity): pages and filters are
 * cached so revisiting one is instant, the previous rows stay on screen while
 * the next load.
 *
 * **An entry's details open under its row** (an accordion, one at a time — `ActivityList`), drawn from the
 * row the list read: there is no page of its own and no request for it. An old `/activity/<id>` address
 * goes back to the list.
 */
export function ActivityPage() {
  const activity = useActivity()
  // The dropdown choices are loaded when the Filters grid is opened, not when the page opens.
  const [wantOptions, setWantOptions] = useState(false)
  const options = useActivityFilterOptions(wantOptions)
  const { filters, data } = activity
  const { '*': splat } = useParams()

  if (splat) return <Navigate to={LIST_PATH} replace />

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh refreshing={activity.isFetching} onRefresh={activity.retry} />

      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        <ActivityToolbar
          filters={filters}
          users={options.users}
          roles={options.roles}
          hasFilters={activity.hasFilters}
          rangeInvalid={activity.rangeInvalid}
          onChange={activity.setFilters}
          onReset={activity.resetFilters}
          onWantOptions={() => setWantOptions(true)}
        />

        <section
          aria-label="Activity"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          {/* Thin activity bar: results stay on screen while a refresh runs. */}
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
              activity.isFetching && !activity.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />

          <HighlightQuery query={filters.search}>
            <ActivityList
              items={activity.items}
              isPending={activity.isPending}
              error={activity.error}
              hasFilters={activity.hasFilters}
              isStale={activity.isShowingPrevious}
              onRetry={activity.retry}
              onClearFilters={activity.resetFilters}
            />
          </HighlightQuery>

          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={filters.pageSize}
              total={data.total}
              totalPages={data.total_pages}
              onPageChange={(page) => activity.setFilters({ page })}
              onPageSizeChange={(pageSize) => activity.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>
    </div>
  )
}
