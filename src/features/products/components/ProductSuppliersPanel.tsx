import { useState } from 'react'
import { DetailSection } from '../../../components/ui/DetailSection.tsx'
import { Highlight, HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { IconAction } from '../../../components/ui/IconAction.tsx'
import { KpiCards } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import {
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TruckIcon,
  UserPlusIcon,
} from '../../../components/ui/icons.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import type { Supplier } from '../../../lib/api/suppliers.ts'
import { useProductOperations } from '../hooks/useProductOperations.ts'
import { useSupplierByCode, useSupplierList } from '../hooks/useSuppliers.ts'
import { PurchasingFacts } from './VariantStockSection.tsx'
import { SupplierDialog } from './SupplierDialog.tsx'
import { Field } from '../../../components/ui/DetailSection.tsx'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const TH = 'px-3 py-2.5 text-left text-[0.7rem] font-bold'
const TD = 'px-3 py-2.5 text-[0.85rem]'
const NOTICE_MS = 4000

const emptySupplier = (code: string): Supplier => ({
  code,
  name: '',
  contactName: '',
  email: '',
  phone: '',
  leadTimeDays: null,
  address: '',
  note: '',
  products: 0,
  updatedAt: '',
})

const dash = (value: string | number | null) =>
  value === null || value === '' ? '—' : value

/**
 * The Suppliers & costs tab: which supplier each variant has and what it costs, plus the directory of
 * suppliers. Supplier details are filled in once and shown on every product of that supplier. Plain server
 * data: asked for only when the tab is opened.
 */
export function ProductSuppliersPanel({
  productId,
  shop,
  canManage,
}: {
  productId: string
  shop: string | undefined
  canManage: boolean
}) {
  const operations = useProductOperations(productId, shop)
  const list = useSupplierList(shop)
  const [variantId, setVariantId] = useState('')
  const [editing, setEditing] = useState<Supplier | null | undefined>(undefined)
  const [notice, setNotice] = useState('')

  const variants = operations.data?.variants ?? []
  const variant = variants.find((item) => item.id === variantId) ?? variants[0] ?? null
  const { supplier } = useSupplierByCode(variant?.supplierCode ?? '', shop)
  const [searchDraft, setSearchDraft] = useDebouncedField(list.search, list.setSearch)

  const codes = new Set(variants.map((item) => item.supplierCode).filter(Boolean))
  const withSupplier = variants.filter((item) => item.supplierCode !== '').length

  const saved = (message: string) => {
    setEditing(undefined)
    setNotice(message)
    window.setTimeout(() => setNotice(''), NOTICE_MS)
  }

  return (
    <div className="flex flex-col gap-3">
      <KpiCards
        compact
        items={[
          {
            label: 'Suppliers on this product',
            value: operations.data ? codes.size : '—',
            icon: TruckIcon,
          },
          {
            label: 'Variants with a supplier',
            value: operations.data ? `${withSupplier} of ${variants.length}` : '—',
            icon: TruckIcon,
          },
          {
            label: 'Suppliers with no name yet',
            value: list.data ? (list.data.withoutName ?? 0) : '—',
            icon: UserPlusIcon,
            tone: (list.data?.withoutName ?? 0) > 0 ? 'warning' : 'default',
          },
        ]}
      />

      {notice && (
        <p role="status" className="text-accent text-[0.82rem] font-medium">
          {notice}
        </p>
      )}

      {operations.error && (
        <p role="alert" className="text-danger text-[0.85rem]">
          {operations.error}{' '}
          <button type="button" className="underline" onClick={operations.retry}>
            Try again
          </button>
        </p>
      )}

      {variants.length > 1 && (
        <div className="border-border-strong bg-surface flex max-w-md items-center border px-3 py-2">
          <SelectField
            id="supplier-variant"
            label="Variant"
            inline
            compact
            value={variant?.id ?? ''}
            options={variants.map((item) => ({
              value: item.id,
              label: item.title || item.sku,
            }))}
            onChange={setVariantId}
          />
        </div>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <DetailSection
          title="Supplier"
          icon={TruckIcon}
          tinted
          compact
          actions={
            canManage && variant && variant.supplierCode !== '' ? (
              <IconAction
                label="Edit"
                accessibleLabel="Edit supplier"
                icon={PencilIcon}
                onClick={() =>
                  setEditing(supplier ?? emptySupplier(variant.supplierCode))
                }
              />
            ) : undefined
          }
        >
          {!variant ? (
            <p className="text-text-muted text-[0.85rem]">
              {operations.isPending ? 'Loading…' : 'No variant found.'}
            </p>
          ) : variant.supplierCode === '' ? (
            <p className="text-text-muted text-[0.85rem]">
              No supplier is recorded for this variant.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <Field label="Code">{variant.supplierCode}</Field>
                <Field label="Name">
                  {supplier?.name ? (
                    supplier.name
                  ) : (
                    <span className="text-warning">Name not filled in yet</span>
                  )}
                </Field>
                <Field label="Contact">{dash(supplier?.contactName ?? null)}</Field>
                <Field label="Lead time (days)">
                  {dash(supplier?.leadTimeDays ?? null)}
                </Field>
                <Field label="Email">{dash(supplier?.email ?? null)}</Field>
                <Field label="Phone">{dash(supplier?.phone ?? null)}</Field>
              </div>
              {supplier && (
                <p className="text-text-muted text-[0.78rem]">
                  Used on {supplier.products} products — changes apply to all of them.
                </p>
              )}
            </div>
          )}
        </DetailSection>

        <DetailSection title="Costs and last order" icon={TruckIcon} tinted compact>
          {variant ? (
            <>
              <PurchasingFacts variant={variant} />
              {operations.data?.sageDataAsOf && (
                <p className="text-text-muted mt-2 text-[0.75rem]">
                  Sage data as of {operations.data.sageDataAsOf}
                </p>
              )}
            </>
          ) : (
            <p className="text-text-muted text-[0.85rem]">Nothing to show.</p>
          )}
        </DetailSection>
      </div>

      <DetailSection title="All suppliers" icon={TruckIcon} tinted compact flush>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="relative min-w-0 flex-1">
            <SearchIcon
              width={16}
              height={16}
              aria-hidden="true"
              className="text-text-muted absolute top-1/2 left-3 -translate-y-1/2"
            />
            <input
              type="search"
              aria-label="Search suppliers"
              placeholder="Search by code, name, contact or email"
              maxLength={100}
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="bg-bg text-text focus-visible:outline-accent h-10 w-full rounded-lg border pr-3 pl-9 text-[0.88rem] focus-visible:outline-2"
            />
          </div>
          {canManage && (
            <button
              type="button"
              className={`${BUTTON} border-accent bg-accent text-white`}
              onClick={() => setEditing(null)}
            >
              <PlusIcon width={14} height={14} aria-hidden="true" />
              Add a new supplier
            </button>
          )}
        </div>

        {list.error ? (
          <p role="alert" className="text-danger px-4 pb-4 text-[0.85rem]">
            {list.error}{' '}
            <button type="button" className="underline" onClick={list.retry}>
              Try again
            </button>
          </p>
        ) : (
          <HighlightQuery query={list.search}>
            <div className="max-h-[26rem] overflow-auto" aria-busy={list.isFetching}>
              <table className="w-full min-w-[44rem] table-fixed border-collapse">
                <thead className="bg-table-head text-text border-border-strong sticky top-0 z-10 border-y">
                  <tr>
                    <th className={TH}>Code</th>
                    <th className={TH}>Name</th>
                    <th className={TH}>Contact</th>
                    <th className={TH}>Email</th>
                    <th className={`${TH} w-28`}>Lead time</th>
                    <th className={`${TH} w-24`}>Products</th>
                    {canManage && <th className={`${TH} w-20 text-center`}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {list.isPending ? (
                    Array.from({ length: 5 }, (_, index) => (
                      <tr key={index} className="border-border border-b">
                        <td colSpan={canManage ? 7 : 6} className={TD}>
                          <div className="bg-border/60 h-4 animate-pulse rounded" />
                        </td>
                      </tr>
                    ))
                  ) : list.items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canManage ? 7 : 6}
                        className={`${TD} text-text-muted text-center`}
                      >
                        No suppliers found.
                      </td>
                    </tr>
                  ) : (
                    list.items.map((item) => (
                      <tr
                        key={item.code}
                        className="border-border hover:bg-accent-tint/60 border-b"
                      >
                        <td className={`${TD} truncate font-semibold`}>
                          <Highlight text={item.code} />
                        </td>
                        <td className={`${TD} truncate`}>
                          {item.name ? (
                            <Highlight text={item.name} />
                          ) : (
                            <span className="text-warning">Not filled in yet</span>
                          )}
                        </td>
                        <td className={`${TD} truncate`}>
                          <Highlight text={item.contactName || '—'} />
                        </td>
                        <td className={`${TD} truncate`}>
                          <Highlight text={item.email || '—'} />
                        </td>
                        <td className={TD}>{dash(item.leadTimeDays)}</td>
                        <td className={TD}>{item.products}</td>
                        {canManage && (
                          <td className={`${TD} text-center`}>
                            <button
                              type="button"
                              className={ROW_ACTION}
                              aria-label={`Edit supplier ${item.code}`}
                              onClick={() => setEditing(item)}
                            >
                              <PencilIcon
                                width={ROW_ACTION_ICON}
                                height={ROW_ACTION_ICON}
                                aria-hidden="true"
                              />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </HighlightQuery>
        )}

        <PaginationFooter
          page={list.data?.page ?? list.page}
          pageSize={list.pageSize}
          total={list.data?.total ?? 0}
          totalPages={list.data?.totalPages ?? 1}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
        />
      </DetailSection>

      {editing !== undefined && (
        <SupplierDialog
          supplier={editing}
          shop={shop}
          onClose={() => setEditing(undefined)}
          onSaved={saved}
        />
      )}
    </div>
  )
}
