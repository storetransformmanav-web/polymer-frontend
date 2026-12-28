import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { PoundIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import type { PriceKind } from '../../../lib/api/pricing.ts'
import { CreateListDialog } from '../components/PriceDialogs.tsx'
import { PriceListDetailsView } from '../components/PriceListDetailsView.tsx'
import { PriceListsList } from '../components/PriceListsList.tsx'
import { PriceListsToolbar } from '../components/PriceListsToolbar.tsx'
import { usePriceLists } from '../hooks/usePricing.ts'
import { LIST_PATH, listPath, parseListAddress, tabKey } from '../utils/format.ts'

const MAX_TABS = 10
const SCROLL_VIEW = 'relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto'

interface Tab {
  key: string
  label: string
  path: string
}

/**
 * SparkLayer → Price controlling: the price lists (or customer price sets) from `GET /api/pricing/lists`,
 * laid out like the Sage lists — the search row, then the table in its own scrolling box with the
 * pagination under it. A list's code or View button opens its prices in this same page as a tab of its
 * own (`/sparklayer/price-controlling/<code>`); the list stays mounted behind, so Back finds it as it was.
 */
export function PricingPage() {
  const lists = usePriceLists()
  const { filters, data } = lists
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const { canManage } = useAccess('pricing')

  const open = parseListAddress(splat)
  const activeKey = open ? tabKey(open.code, open.kind) : null

  const [tabs, setTabs] = useState<Tab[]>([])
  const [lastKey, setLastKey] = useState<string | null>(null)
  if (activeKey !== lastKey) {
    setLastKey(activeKey)
    if (open && activeKey && !tabs.some((tab) => tab.key === activeKey)) {
      const tab: Tab = {
        key: activeKey,
        label: open.code,
        path: listPath(open.code, open.kind),
      }
      setTabs((current) =>
        current.some((candidate) => candidate.key === activeKey)
          ? current
          : [...current, tab].slice(-MAX_TABS),
      )
    }
  }

  function closeTab(key: string) {
    const index = tabs.findIndex((tab) => tab.key === key)
    const neighbour = tabs[index + 1] ?? tabs[index - 1]
    setTabs((current) => current.filter((tab) => tab.key !== key))
    if (key === activeKey) navigate(neighbour?.path ?? LIST_PATH)
  }

  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const preview = open
    ? (lists.items.find((item) => item.code === open.code && item.kind === open.kind) ??
      null)
    : null
  const openKey = open ? tabKey(open.code, open.kind) : ''
  // Names the open tab once its list has loaded (returns the same array when nothing changes).
  const onLoaded = (name: string) =>
    setTabs((current) =>
      current.some((tab) => tab.key === openKey && tab.label !== name)
        ? current.map((tab) => (tab.key === openKey ? { ...tab, label: name } : tab))
        : current,
    )

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh
        visible={!activeKey}
        refreshing={lists.isFetching}
        onRefresh={lists.retry}
      />

      <OpenTabsBar
        tabs={tabs.map((tab) => ({
          id: tab.key,
          label: tab.label,
          kind: 'Price list',
          title: tab.label,
        }))}
        activeId={activeKey}
        navLabel="Open price lists"
        listLabel="All Price Lists"
        kind="Price list"
        historyLabel="Opened price lists"
        icon={PoundIcon}
        onShowList={() => navigate(LIST_PATH)}
        onSelect={(key) => {
          const tab = tabs.find((candidate) => candidate.key === key)
          if (tab) navigate(tab.path)
        }}
        onClose={closeTab}
        onClear={() => {
          setTabs([])
          if (activeKey) navigate(LIST_PATH)
        }}
      />

      {open && (
        <div className={SCROLL_VIEW}>
          <PriceListDetailsView
            key={openKey}
            code={open.code}
            kind={open.kind as PriceKind}
            preview={preview}
            onBack={() => navigate(LIST_PATH)}
            onLoaded={onLoaded}
          />
        </div>
      )}

      <div className={activeKey ? 'hidden' : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'}>
        <PriceListsToolbar
          filters={filters}
          hasFilters={lists.hasFilters}
          onChange={lists.setFilters}
          onReset={lists.resetFilters}
          actions={
            canManage && filters.kind === 'list' ? (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="bg-accent flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-0 px-4 text-[0.82rem] font-semibold text-white hover:opacity-90"
              >
                + New price list
              </button>
            ) : undefined
          }
        />

        {notice && <FormMessage tone="success">{notice}</FormMessage>}

        <section
          aria-label="Price lists"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
              lists.isFetching && !lists.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />
          <HighlightQuery query={filters.search}>
            <PriceListsList
              items={lists.items}
              isPending={lists.isPending}
              error={lists.error}
              hasFilters={lists.hasFilters}
              isStale={lists.isShowingPrevious}
              onOpen={(list) => navigate(listPath(list.code, list.kind))}
              onRetry={lists.retry}
              onClearFilters={lists.resetFilters}
            />
          </HighlightQuery>
          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={filters.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={(page) => lists.setFilters({ page })}
              onPageSizeChange={(pageSize) => lists.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>

      {creating && (
        <CreateListDialog
          onClose={() => setCreating(false)}
          onCreated={(list, message) => {
            setCreating(false)
            setNotice(message)
            navigate(listPath(list.code, list.kind))
          }}
        />
      )}
    </div>
  )
}
