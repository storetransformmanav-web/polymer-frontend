import { useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { Highlight, HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { AlertTriangleIcon, SearchIcon, XIcon } from '../../../components/ui/icons.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { Badge } from '../../../components/ui/Badge.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import type {
  PriceCustomer,
  PriceCustomersWriteResponse,
} from '../../../lib/api/pricing.ts'
import { parseCodes } from '../utils/format.ts'
import { usePriceCustomers, usePricingWrites } from '../hooks/usePricing.ts'
import { PricingConfirmDialog } from './PricingConfirmDialog.tsx'

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 align-middle text-[0.7rem] font-bold leading-tight tracking-wide uppercase backdrop-blur'
const TD = 'px-3 py-2.5 align-middle text-[0.85rem]'
const BTN =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.8rem] font-semibold transition-colors'

/** The API's "customer codes": the account reference, else the customer's id. */
const codeOf = (customer: PriceCustomer) => customer.accountRef || customer.id

function summary(result: PriceCustomersWriteResponse): string {
  const parts = [
    result.added ? `${result.added} added` : '',
    result.removed ? `${result.removed} removed` : '',
    result.unchanged ? `${result.unchanged} unchanged` : '',
    result.notWholesale ? `${result.notWholesale} not wholesale` : '',
    result.queued ? `${result.queued} sending to Shopify` : '',
  ].filter(Boolean)
  return [result.message, parts.join(' · ')].filter(Boolean).join(' — ')
}

/**
 * The customers on a price list (`GET …/customers`), with a search box, paging, **Add customers** (their
 * codes, `POST …/customers { add }`) and a per-row **Remove** (`{ remove }`). Both ask first; with several
 * lists the lowest price wins, so the question says so. Shopify is updated straight after by the backend.
 */
export function PriceCustomersPanel({
  code,
  canManage,
}: {
  code: string
  canManage: boolean
}) {
  const customers = usePriceCustomers(code, true)
  const { changeCustomers } = usePricingWrites()
  const [applied, setApplied] = useState('')
  const [search, setSearch] = useDebouncedField(applied, (value) => {
    setApplied(value)
    customers.setFilters({ search: value })
  })
  const [adding, setAdding] = useState(false)
  const [codesText, setCodesText] = useState('')
  const [removing, setRemoving] = useState<PriceCustomer | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const data = customers.data
  const codes = parseCodes(codesText)

  return (
    <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1">
      {notice && <FormMessage tone="success">{notice}</FormMessage>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg border px-3.5 focus-within:outline-2">
          <SearchIcon width={16} height={16} className="text-text-muted shrink-0" />
          <input
            type="search"
            aria-label="Search customers on this list"
            placeholder="Search name, email, company or account ref…"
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
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setCodesText('')
              setAdding(true)
            }}
            className="bg-accent inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-4 text-[0.82rem] font-semibold text-white hover:opacity-90"
          >
            + Add customers
          </button>
        )}
      </div>

      {customers.error ? (
        <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertTriangleIcon width={26} height={26} className="text-danger" />
          <p className="text-text m-0 text-[0.9rem]">{customers.error}</p>
          <button type="button" className={BTN} onClick={customers.retry}>
            Try again
          </button>
        </div>
      ) : (
        <div className="border-border relative overflow-auto rounded-lg border lg:min-h-0 lg:flex-1">
          <HighlightQuery query={applied}>
            <table className="w-full min-w-[52rem] border-collapse">
              <thead>
                <tr>
                  <th className={`${TH} text-left`}>Customer</th>
                  <th className={`${TH} text-left`}>Email</th>
                  <th className={`${TH} text-left`}>Company</th>
                  <th className={`${TH} text-left`}>Account ref</th>
                  <th className={`${TH} text-center`}>Wholesale</th>
                  <th className={`${TH} text-center`}>Shopify</th>
                  {canManage && <th className={`${TH} text-center`}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {customers.isPending ? (
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i}>
                      <td colSpan={7} className="px-3 py-3">
                        <div className="bg-surface h-5 animate-pulse rounded" />
                      </td>
                    </tr>
                  ))
                ) : data && data.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-text-muted p-8 text-center text-[0.9rem]"
                    >
                      {applied
                        ? 'No customers match your search.'
                        : 'No customers on this list yet.'}
                    </td>
                  </tr>
                ) : (
                  data?.items.map((customer) => (
                    <tr
                      key={customer.id || customer.accountRef}
                      className="border-border hover:bg-accent-tint/60 border-b"
                    >
                      <td className={`${TD} font-semibold`}>
                        <Highlight text={customer.name || '—'} />
                      </td>
                      <td className={TD}>
                        <Highlight text={customer.email || '—'} />
                      </td>
                      <td className={TD}>
                        <Highlight text={customer.company || '—'} />
                      </td>
                      <td className={TD}>
                        <Highlight text={customer.accountRef || '—'} />
                      </td>
                      <td className={`${TD} text-center`}>
                        <Badge tone={customer.wholesale ? 'success' : 'neutral'}>
                          {customer.wholesale ? 'Yes' : 'No'}
                        </Badge>
                      </td>
                      <td className={`${TD} text-center`}>
                        {customer.syncStatus || '—'}
                      </td>
                      {canManage && (
                        <td className={`${TD} text-center`}>
                          <button
                            type="button"
                            aria-label={`Remove ${customer.name || codeOf(customer)} from this list`}
                            className={`${BTN} text-danger`}
                            onClick={() => setRemoving(customer)}
                          >
                            Remove
                          </button>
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
          pageSize={customers.filters.pageSize}
          total={data.total}
          totalPages={data.totalPages}
          onPageChange={(page) => customers.setFilters({ page })}
          onPageSizeChange={(pageSize) => customers.setFilters({ pageSize })}
        />
      )}

      {adding && (
        <PricingConfirmDialog
          title="Add customers to this list"
          confirmLabel={`Yes, add ${codes.length || ''}`.trim()}
          confirmDisabled={codes.length === 0}
          wide
          onClose={() => setAdding(false)}
          onConfirm={async () => {
            const result = await changeCustomers.mutateAsync({ code, add: codes })
            setAdding(false)
            setNotice(summary(result))
          }}
        >
          <div className="flex flex-col gap-2 text-left">
            <label htmlFor="pc-codes" className="text-text text-[0.78rem] font-semibold">
              Customer codes
            </label>
            <textarea
              id="pc-codes"
              rows={4}
              value={codesText}
              onChange={(event) => setCodesText(event.target.value)}
              placeholder="CUSTOMER001, CUSTOMER002"
              className="border-border bg-bg text-text focus:border-accent focus:outline-accent-tint w-full rounded-lg border px-3 py-2 text-[0.85rem] outline-none focus:outline-2"
            />
            <p className="text-text-muted m-0 text-[0.78rem]">
              Separate codes with commas, spaces or new lines. Their other price lists
              stay; with several lists the lowest price wins. The change is sent to
              Shopify straight after.
              {codes.length > 0 &&
                ` ${codes.length} ${codes.length === 1 ? 'code' : 'codes'} entered.`}
            </p>
          </div>
        </PricingConfirmDialog>
      )}

      {removing && (
        <PricingConfirmDialog
          title={`Remove ${removing.name || codeOf(removing)}?`}
          confirmLabel="Yes, remove"
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const result = await changeCustomers.mutateAsync({
              code,
              remove: [codeOf(removing)],
            })
            setRemoving(null)
            setNotice(summary(result))
          }}
        >
          <p className="text-text m-0 text-left text-[0.9rem]">
            This customer stops using this list; their other lists stay. The change is
            sent to Shopify straight after.
          </p>
        </PricingConfirmDialog>
      )}
    </div>
  )
}
