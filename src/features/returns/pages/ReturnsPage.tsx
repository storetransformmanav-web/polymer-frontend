import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { ArchiveIcon, SearchIcon, XIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { RETURN_STATUSES, type ReturnRecord } from '../../../lib/api/returns.ts'
import { ReturnDetailsView } from '../components/ReturnDetailsView.tsx'
import { ReturnsList } from '../components/ReturnsList.tsx'
import { SECONDARY } from '../components/shared.tsx'
import {
  useReturnFilters,
  type ReturnFilters,
  type ReturnPeriod,
} from '../hooks/useReturnFilters.ts'
import { useReturnsList } from '../hooks/useReturnQueries.ts'
import { humanize, returnTitle } from '../utils/format.ts'

const LIST_PATH = '/returns'
const MAX_TABS = 10

interface ReturnTab {
  id: string
  label: string
  preview?: ReturnRecord
}

const pathOf = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`

/**
 * **Returns**: every return at `/returns`, and one return at `/returns/:id`, opened in this same
 * page as a tab (the list stays mounted, hidden). Searching, filtering and paging are the
 * server's work; `counts` fills the status choices.
 */
export function ReturnsPage() {
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const first = splat?.split('/')[0] ?? ''
  const activeId = first ? decodeURIComponent(first) : null
  const { filters, params, setFilters, reset, hasFilters } = useReturnFilters()
  const list = useReturnsList(params)
  const data = list.data

  // A tab opens when the address arrives at a return (so closing one can't reopen it).
  const [tabs, setTabs] = useState<ReturnTab[]>([])
  const [lastId, setLastId] = useState<string | null>(null)
  if (activeId !== lastId) {
    setLastId(activeId)
    if (activeId && !tabs.some((tab) => tab.id === activeId)) {
      setTabs([...tabs, { id: activeId, label: 'Return' }].slice(-MAX_TABS))
    }
  }
  const active = tabs.find((tab) => tab.id === activeId)

  function open(record: ReturnRecord) {
    const tab = { id: record.id, label: returnTitle(record), preview: record }
    setTabs((current) =>
      current.some((item) => item.id === record.id)
        ? current.map((item) => (item.id === record.id ? tab : item))
        : [...current, tab].slice(-MAX_TABS),
    )
    navigate(pathOf(record.id))
  }

  function close(id: string) {
    const index = tabs.findIndex((tab) => tab.id === id)
    const neighbour = tabs[index + 1] ?? tabs[index - 1]
    setTabs(tabs.filter((tab) => tab.id !== id))
    if (id === activeId) navigate(neighbour ? pathOf(neighbour.id) : LIST_PATH)
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <OpenTabsBar
        tabs={tabs.map((tab) => ({ id: tab.id, label: tab.label }))}
        activeId={activeId}
        navLabel="Open returns"
        listLabel="All Returns"
        kind="Return"
        historyLabel="Opened returns"
        icon={ArchiveIcon}
        onShowList={() => navigate(LIST_PATH)}
        onSelect={(id) => navigate(pathOf(id))}
        onClose={close}
        onClear={() => {
          setTabs([])
          navigate(LIST_PATH)
        }}
      />

      {activeId && (
        <div className="relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <ReturnDetailsView
            key={activeId}
            reference={activeId}
            preview={active?.preview}
            onBack={() => navigate(LIST_PATH)}
          />
        </div>
      )}

      <div className={activeId ? 'hidden' : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'}>
        <ReturnsToolbar
          filters={filters}
          counts={data?.counts ?? {}}
          hasFilters={hasFilters}
          onChange={setFilters}
          onReset={reset}
        />

        <HeaderRefresh
          visible={!activeId}
          refreshing={list.isFetching}
          onRefresh={() => void list.refetch()}
        />

        <section
          aria-label="Returns"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          {list.isError && (
            <div className="flex flex-col items-start gap-2 p-4">
              <FormMessage tone="error">{toUserMessage(list.error)}</FormMessage>
              <button
                type="button"
                className={SECONDARY}
                onClick={() => void list.refetch()}
              >
                Try again
              </button>
            </div>
          )}
          {list.isPending ? (
            <p role="status" className="text-text-muted m-0 p-10 text-center">
              Loading returns…
            </p>
          ) : data && data.items.length === 0 ? (
            <p className="text-text-muted m-0 p-10 text-center text-[0.88rem]">
              No returns match. Try a longer period or clear the filters.
            </p>
          ) : (
            data && (
              <HighlightQuery query={filters.search}>
                <ReturnsList
                  items={data.items}
                  stale={list.isPlaceholderData}
                  onOpen={open}
                />
              </HighlightQuery>
            )
          )}
          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={filters.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={(page) => setFilters({ page })}
              onPageSizeChange={(pageSize) => setFilters({ pageSize })}
            />
          )}
        </section>
      </div>
    </div>
  )
}

function ReturnsToolbar({
  filters,
  counts,
  hasFilters,
  onChange,
  onReset,
}: {
  filters: ReturnFilters
  counts: Record<string, number>
  hasFilters: boolean
  onChange: (changes: Partial<ReturnFilters>) => void
  onReset: () => void
}) {
  const [search, setSearch] = useDebouncedField(filters.search, (value) =>
    onChange({ search: value }),
  )
  const counted = (label: string, key: string) =>
    counts[key] === undefined
      ? label
      : `${label} (${counts[key].toLocaleString('en-GB')})`
  return (
    <section
      aria-label="Return filters"
      className="border-border bg-bg flex flex-col gap-3 rounded-2xl border p-4 lg:flex-row lg:items-center"
    >
      <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 focus-within:outline-2 lg:flex-1">
        <SearchIcon className="text-text-muted shrink-0" />
        <input
          type="search"
          aria-label="Search returns"
          placeholder="Search order, customer or product…"
          maxLength={100}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.9rem] outline-none [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:flex lg:items-center">
        <div className="min-w-0 lg:w-44">
          <SelectField
            id="return-status"
            label="Status"
            hideLabel
            value={filters.status}
            options={[
              { value: '', label: counted('All statuses', 'ALL') },
              ...RETURN_STATUSES.map((status) => ({
                value: status,
                label: counted(humanize(status), status),
              })),
            ]}
            onChange={(status) => onChange({ status: status as ReturnFilters['status'] })}
          />
        </div>
        <div className="min-w-0 lg:w-40">
          <SelectField
            id="return-period"
            label="Period"
            hideLabel
            value={filters.period}
            options={[
              { value: '30', label: 'Last 30 days' },
              { value: '7', label: 'Last 7 days' },
              { value: 'year', label: 'This year' },
              { value: 'all', label: 'All time' },
            ]}
            onChange={(period) => onChange({ period: period as ReturnPeriod })}
          />
        </div>
        <div className="min-w-0 lg:w-44">
          <SelectField
            id="return-created-in"
            label="Created in"
            hideLabel
            value={filters.createdIn}
            options={[
              { value: '', label: 'Created anywhere' },
              { value: 'crm', label: 'Created in the CRM' },
              { value: 'shopify', label: 'Created in Shopify' },
            ]}
            onChange={(createdIn) =>
              onChange({ createdIn: createdIn as ReturnFilters['createdIn'] })
            }
          />
        </div>
        <div className="min-w-0 lg:w-36">
          <SelectField
            id="return-order"
            label="Order"
            hideLabel
            value={filters.order}
            options={[
              { value: 'desc', label: 'Newest first' },
              { value: 'asc', label: 'Oldest first' },
            ]}
            onChange={(order) => onChange({ order: order as 'asc' | 'desc' })}
          />
        </div>
      </div>
      <button
        type="button"
        disabled={!hasFilters && search === ''}
        onClick={() => {
          setSearch('')
          onReset()
        }}
        className="border-border text-text-muted hover:border-danger hover:text-danger flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border bg-transparent px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
      >
        <XIcon width={14} height={14} />
        Clear All
      </button>
    </section>
  )
}
