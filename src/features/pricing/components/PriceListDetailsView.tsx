import { useEffect, useState } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  HeaderChip,
  HeaderTile,
  StatusPill,
  DetailsHeader,
} from '../../../components/ui/DetailsHeader.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { Highlight, HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { PoundIcon, SearchIcon, XIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { useAccess } from '../../../hooks/useAccess.ts'
import type { PriceKind, PriceList, PriceRow } from '../../../lib/api/pricing.ts'
import { usePrices, type PriceFlag } from '../hooks/usePricing.ts'
import { ListFieldEdit } from './ListFieldEdit.tsx'
import { dateTime, methodLabel, money, percent } from '../utils/format.ts'
import { PriceActivityPanel } from './PriceActivityPanel.tsx'
import { PriceCustomersPanel } from './PriceCustomersPanel.tsx'
import { RecalcDialog } from './RecalcDialog.tsx'
import { EndPriceDialog, PriceDialog, SwitchListDialog } from './PriceDialogs.tsx'

const BTN =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.8rem] font-semibold transition-colors disabled:opacity-50'
const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 align-middle text-[0.7rem] font-bold leading-tight tracking-wide uppercase backdrop-blur'
const TD = 'px-3 py-2.5 align-middle text-[0.85rem]'

const TAB_LABELS: Record<TabId, string> = {
  prices: 'Prices',
  customers: 'Customers',
  activity: 'Activity',
  note: 'Note',
}

const FLAG_LABEL: Record<PriceFlag, string> = {
  all: 'All',
  out_of_date: 'Out of date',
  zero: '£0 prices',
  above_retail: 'Above retail',
  not_on_website: 'Not on website',
}

type TabId = 'prices' | 'customers' | 'activity' | 'note'

type Dialog =
  | { kind: 'recalc' }
  | { kind: 'switch' }
  | { kind: 'price'; row?: PriceRow }
  | { kind: 'end'; row: PriceRow }

interface Props {
  code: string
  kind: PriceKind
  /** The list's row from the list page, drawn while the full answer loads. */
  preview: PriceList | null
  onBack: () => void
  onLoaded: (name: string) => void
}

/**
 * One price list: the header (name, On / Off, the counts), Rename / Switch buttons for those who may manage
 * pricing, and the list's prices — filtered by the counters, searched, paged. Everything shown, including
 * the flags and the margin, is the server's; with `costs_hidden` no cost or margin is shown.
 */
export function PriceListDetailsView({ code, kind, preview, onBack, onLoaded }: Props) {
  const prices = usePrices(code, kind)
  const { canManage } = useAccess('pricing')
  // Customers belong to a price list; a customer's own prices have none.
  const tabs: TabId[] =
    kind === 'list'
      ? ['prices', 'customers', 'activity', 'note']
      : ['prices', 'activity', 'note']
  const [tab, setTab] = useState<TabId>('prices')
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [applied, setApplied] = useState('')
  const [search, setSearch] = useDebouncedField(applied, (value) => {
    setApplied(value)
    prices.setFilters({ search: value })
  })
  const data = prices.data
  const list = data?.list ?? preview
  const currency = data?.shop?.currency || 'GBP'
  const hidden = data?.costsHidden ?? false
  const loadedName = data?.list?.name ?? ''
  useEffect(() => {
    if (loadedName) onLoaded(loadedName)
  }, [loadedName, onLoaded])

  const counters: { flag: PriceFlag; count: number | null }[] = list
    ? [
        { flag: 'all', count: list.products },
        { flag: 'out_of_date', count: list.outOfDate },
        { flag: 'zero', count: list.zeroPrices },
        { flag: 'above_retail', count: list.aboveRetail },
        { flag: 'not_on_website', count: list.notOnWebsite },
      ]
    : []

  const saved = (message: string) => {
    setDialog(null)
    setNotice(message)
  }

  return (
    <article className="border-border bg-bg overflow-hidden rounded-2xl border lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
      <DetailsHeader
        className="border-border mx-4 mt-4 shrink-0 border-b pb-3 sm:mx-5"
        visual={
          <HeaderTile>
            <PoundIcon width={24} height={24} />
          </HeaderTile>
        }
        title={
          list ? (
            <ListFieldEdit
              list={list}
              field="name"
              canEdit={canManage}
              asTitle
              onSaved={saved}
            />
          ) : (
            code
          )
        }
        status={
          list && (
            <StatusPill
              label={`Status: ${list.isActive ? 'On' : 'Off'}`}
              tone={list.isActive ? 'success' : 'neutral'}
            />
          )
        }
        chips={
          list && (
            <>
              <HeaderChip label="Code" showLabel>
                {list.code}
              </HeaderChip>
              {list.source && (
                <HeaderChip label="Source" showLabel>
                  {list.source}
                </HeaderChip>
              )}
              <HeaderChip label="Updated" showLabel>
                {dateTime(list.updatedAt)}
              </HeaderChip>
            </>
          )
        }
        actions={
          canManage &&
          list && (
            <>
              <button
                type="button"
                className={BTN}
                onClick={() => setDialog({ kind: 'recalc' })}
              >
                Recalculate
              </button>
              <button
                type="button"
                className={BTN}
                onClick={() => setDialog({ kind: 'switch' })}
              >
                {list.isActive ? 'Switch off' : 'Switch on'}
              </button>
            </>
          )
        }
        onBack={onBack}
        backLabel="Back to list"
      />

      <div
        role="tablist"
        aria-label="Sections"
        className="border-border mx-4 flex shrink-0 gap-1 overflow-x-auto border-b sm:mx-5"
      >
        {tabs.map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-4 py-3 text-[0.88rem] font-semibold whitespace-nowrap transition-colors ${
              tab === id
                ? 'border-accent text-accent'
                : 'text-text-muted hover:text-text border-transparent'
            }`}
          >
            {TAB_LABELS[id]}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 p-3 sm:p-4 lg:min-h-0 lg:flex-1">
        {notice && <FormMessage tone="success">{notice}</FormMessage>}
        {tab === 'customers' ? (
          <PriceCustomersPanel code={code} canManage={canManage} />
        ) : tab === 'activity' ? (
          <PriceActivityPanel code={code} kind={kind} />
        ) : tab === 'note' ? (
          <section className="border-border rounded-lg border">
            <h2 className="bg-table-head text-text m-0 px-4 py-2.5 text-[0.7rem] font-bold tracking-wide uppercase">
              Note
            </h2>
            <div className="p-4 text-[0.9rem]">
              {list ? (
                <ListFieldEdit
                  list={list}
                  field="note"
                  canEdit={canManage}
                  multiline
                  onSaved={saved}
                />
              ) : (
                <span className="text-text-muted">Loading…</span>
              )}
              {canManage && (
                <p className="text-text-muted m-0 mt-3 text-[0.78rem]">
                  Double-click the note (or its pencil) to change it.
                </p>
              )}
            </div>
          </section>
        ) : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg border px-3.5 focus-within:outline-2">
                <SearchIcon width={16} height={16} className="text-text-muted shrink-0" />
                <input
                  type="search"
                  aria-label="Search prices"
                  placeholder="Search product code or title…"
                  maxLength={100}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.9rem] outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                    className="text-text-muted hover:text-text cursor-pointer border-none bg-none p-0.5"
                  >
                    <XIcon width={14} height={14} />
                  </button>
                )}
              </div>
              <div className="w-full sm:w-64">
                <SelectField
                  inline
                  id="filter-price-flag"
                  label="Show"
                  value={prices.filters.flag}
                  options={counters.map(({ flag, count }) => ({
                    value: flag,
                    label:
                      count === null
                        ? FLAG_LABEL[flag]
                        : `${FLAG_LABEL[flag]} (${count.toLocaleString('en-GB')})`,
                  }))}
                  onChange={(flag) => prices.setFilters({ flag: flag as PriceFlag })}
                />
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'price' })}
                  className="bg-accent inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-4 text-[0.82rem] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  + Add price
                </button>
              )}
            </div>

            {prices.error ? (
              <div
                role="alert"
                className="flex flex-col items-center gap-3 p-8 text-center"
              >
                <p className="text-text m-0 text-[0.9rem]">{prices.error}</p>
                <button type="button" className={BTN} onClick={prices.retry}>
                  Try again
                </button>
              </div>
            ) : (
              <div className="border-border relative overflow-auto rounded-lg border lg:min-h-0 lg:flex-1">
                <HighlightQuery query={applied}>
                  <table className="w-full min-w-[60rem] border-collapse">
                    <thead>
                      <tr>
                        <th className={`${TH} text-left`}>Product</th>
                        <th className={`${TH} text-center`}>From qty</th>
                        <th className={`${TH} text-left`}>How set</th>
                        <th className={`${TH} text-right`}>Value</th>
                        <th className={`${TH} text-right`}>Price</th>
                        <th className={`${TH} text-right`}>Retail</th>
                        {!hidden && <th className={`${TH} text-right`}>Cost</th>}
                        {!hidden && <th className={`${TH} text-right`}>Margin</th>}
                        <th className={`${TH} text-left`}>Flags</th>
                        {canManage && <th className={`${TH} text-center`}>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {prices.isPending ? (
                        Array.from({ length: 6 }, (_, i) => (
                          <tr key={i}>
                            <td colSpan={10} className="px-3 py-3">
                              <div className="bg-surface h-5 animate-pulse rounded" />
                            </td>
                          </tr>
                        ))
                      ) : data && data.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={10}
                            className="text-text-muted p-8 text-center text-[0.9rem]"
                          >
                            No prices to show.
                          </td>
                        </tr>
                      ) : (
                        data?.items.map((row) => (
                          <tr
                            key={`${row.sku}:${row.minQty}`}
                            className="border-border hover:bg-accent-tint/60 border-b"
                          >
                            <td className={TD}>
                              <div className="font-semibold">
                                <Highlight text={row.sku} />
                              </div>
                              <div className="text-text-muted text-[0.78rem]">
                                <Highlight
                                  text={[row.title, row.variantTitle]
                                    .filter(Boolean)
                                    .join(' · ')}
                                />
                              </div>
                            </td>
                            <td className={`${TD} text-center tabular-nums`}>
                              {row.minQty}
                            </td>
                            <td className={TD}>{row.rule || methodLabel(row.method)}</td>
                            <td className={`${TD} text-right tabular-nums`}>
                              {row.value === null
                                ? '—'
                                : row.method === 'percentage'
                                  ? percent(row.value)
                                  : money(row.value, currency)}
                            </td>
                            <td className={`${TD} text-right font-semibold tabular-nums`}>
                              {money(row.price, currency)}
                            </td>
                            <td className={`${TD} text-right tabular-nums`}>
                              {money(row.retail, currency)}
                            </td>
                            {!hidden && (
                              <td className={`${TD} text-right tabular-nums`}>
                                {money(row.cost, currency)}
                              </td>
                            )}
                            {!hidden && (
                              <td className={`${TD} text-right tabular-nums`}>
                                {percent(row.marginPct)}
                              </td>
                            )}
                            <td className={TD}>
                              <div className="flex flex-wrap gap-1">
                                {row.zero && <Badge tone="danger">£0</Badge>}
                                {row.outOfDate && (
                                  <Badge tone="warning">Out of date</Badge>
                                )}
                                {row.aboveRetail && (
                                  <Badge tone="warning">Above retail</Badge>
                                )}
                                {row.workedOut && <Badge tone="info">Worked out</Badge>}
                              </div>
                            </td>
                            {canManage && (
                              <td className={`${TD} text-center`}>
                                <div className="flex justify-center gap-1">
                                  <button
                                    type="button"
                                    className={BTN}
                                    onClick={() => setDialog({ kind: 'price', row })}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className={`${BTN} text-danger`}
                                    onClick={() => setDialog({ kind: 'end', row })}
                                  >
                                    End
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </HighlightQuery>
              </div>
            )}

            {data && data.total > 0 && (
              <PaginationFooter
                compact
                page={data.page}
                pageSize={prices.filters.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                onPageChange={(page) => prices.setFilters({ page })}
                onPageSizeChange={(pageSize) => prices.setFilters({ pageSize })}
              />
            )}
          </>
        )}
      </div>

      {dialog?.kind === 'recalc' && (
        <RecalcDialog
          code={code}
          kind={kind}
          onClose={() => setDialog(null)}
          onApplied={saved}
        />
      )}
      {dialog?.kind === 'switch' && list && (
        <SwitchListDialog list={list} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog?.kind === 'price' && (
        <PriceDialog
          code={code}
          kind={kind}
          row={dialog.row}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
      {dialog?.kind === 'end' && (
        <EndPriceDialog
          code={code}
          kind={kind}
          row={dialog.row}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
    </article>
  )
}
