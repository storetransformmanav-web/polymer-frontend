import { useMemo, type ComponentType, type ReactNode } from 'react'
import { DetailSection } from '../../../components/ui/DetailSection.tsx'
import {
  AlertTriangleIcon,
  BoxesIcon,
  CheckCircleIcon,
  ClockIcon,
  LayersIcon,
  ShoppingCartIcon,
  StoreIcon,
  type IconProps,
  TruckIcon,
} from '../../../components/ui/icons.tsx'
import { plainName } from '../../../lib/api/productOperations.ts'
import type {
  DetailFields,
  OperationsFact,
  OperationsVariant,
} from '../../../lib/api/productOperations.ts'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { useDetailFields, useProductOperations } from '../hooks/useProductOperations.ts'
import {
  dayText,
  fieldValue,
  figure,
  SHOWN_ELSEWHERE,
} from '../utils/operationsFormat.ts'
import { missingInCard } from '../utils/detailEdit.ts'
import { VariantDetailGroups } from './VariantDetailGroups.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'

/** A field's readable name and a source's label: the backend's own when known, else made from the key. */
export interface Names {
  label: (key: string) => string
  source: (key: string) => string
  /** The backend's field list; null until it answers (or if it fails). */
  fields: DetailFields | null
}
const PLAIN_NAMES: Names = { label: plainName, source: (key) => key, fields: null }

/** The facts of one card; the card's own header is drawn by the DetailSection around it. */
function PanelCard({
  children,
}: {
  title: string
  icon: ComponentType<IconProps>
  children: ReactNode
}) {
  return <div>{children}</div>
}

/** A label on the left and its value on the right, with a thin line under it. */
function Row({
  label,
  hint,
  children,
  muted = false,
  stacked = false,
}: {
  label: string
  hint?: string
  children: ReactNode
  muted?: boolean
  /** The label over its value (for a grid of several columns) instead of side by side. */
  stacked?: boolean
}) {
  return (
    <div
      title={hint}
      className={
        stacked
          ? 'border-border flex min-w-0 flex-col gap-0.5 border-b py-2 text-[0.82rem]'
          : 'border-border grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3 border-b py-1.5 text-[0.82rem] last:border-b-0'
      }
    >
      <dt className="text-text-muted m-0 text-[0.7rem] font-bold tracking-wide uppercase">
        {label}
      </dt>
      <dd
        className={`m-0 break-words ${muted ? 'text-text-muted' : 'text-text font-medium'}`}
      >
        {children}
      </dd>
    </div>
  )
}

function Facts({
  title,
  icon,
  facts,
  names,
}: {
  title: string
  icon: ComponentType<IconProps>
  facts: OperationsFact[]
  names: Names
}) {
  return (
    <PanelCard title={title} icon={icon}>
      {facts.length === 0 ? (
        <p className="text-text-muted m-0 py-2 text-[0.82rem]">Nothing recorded.</p>
      ) : (
        <dl className="m-0">
          {facts.map((fact) => (
            <Row key={fact.key} label={names.label(fact.key)}>
              {fact.value}
              {fact.source !== '' && (
                <span className="text-text-muted ml-1.5 text-[0.7rem]">
                  · from {names.source(fact.source)}
                </span>
              )}
            </Row>
          ))}
        </dl>
      )}
    </PanelCard>
  )
}

/**
 * Every field of one section in the backend's groups and order — a field with no value yet shows a dash, so
 * the gaps are visible. Cost fields are left out when the backend says the person can't see costs.
 */
function GroupedFacts({
  title,
  icon,
  section,
  facts,
  fields,
  names,
  hide,
  twoUp = false,
  flow = false,
}: {
  title: string
  icon: ComponentType<IconProps>
  section: 'details' | 'purchasing'
  facts: OperationsFact[]
  fields: DetailFields
  names: Names
  /** Keys drawn somewhere else on the page. */
  hide?: ReadonlySet<string>
  /** Several fields to a row: 2 from `sm`, 4 from `md`, each label over its value. */
  twoUp?: boolean
  /** One flat list with no group headings, flowing down 1 / 2 / 3 columns with a thin line between. */
  flow?: boolean
}) {
  const byKey = new Map(facts.map((fact) => [fact.key, fact]))
  const groups = fields.groups
    .filter((group) => group.section === section)
    .map((group) => ({
      group,
      list: fields.fields.filter(
        (f) =>
          !SHOWN_ELSEWHERE.has(f.key) &&
          !hide?.has(f.key) &&
          f.section === section &&
          f.group === group.key &&
          (fields.canSeeCosts || !f.costs),
      ),
    }))
    .filter(({ list }) => list.length > 0)
  if (flow) {
    return (
      <PanelCard title={title} icon={icon}>
        <dl className="m-0 columns-1 [column-gap:1.5rem] sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5">
          {groups
            .flatMap(({ list }) => list)
            .map((field) => {
              const fact = byKey.get(field.key)
              return (
                <div
                  key={field.key}
                  title={field.help || undefined}
                  className="flex break-inside-avoid flex-col gap-0.5 py-1.5"
                >
                  <dt className="text-text-muted m-0 text-[0.72rem] font-bold tracking-wide uppercase">
                    {field.label || names.label(field.key)}
                  </dt>
                  <dd
                    className={`m-0 text-[0.9rem] break-words ${fact ? 'text-text font-semibold' : 'text-text-muted'}`}
                  >
                    {fieldValue(field, fact)}
                    {fact && fact.source !== '' && (
                      <span className="text-text-muted ml-1.5 text-[0.74rem] font-normal">
                        · {names.source(fact.source)}
                      </span>
                    )}
                  </dd>
                </div>
              )
            })}
        </dl>
      </PanelCard>
    )
  }
  return (
    <PanelCard title={title} icon={icon}>
      {groups.map(({ group, list }) => (
        <div
          key={group.key}
          className="border-border mt-3 border-t pt-2.5 first:mt-0 first:border-t-0 first:pt-0"
        >
          <p className="bg-accent-tint/60 text-accent m-0 mb-0.5 inline-block px-2 py-0.5 text-[0.74rem] font-bold">
            {group.label}
          </p>
          <dl
            className={`m-0 ${twoUp ? 'grid grid-cols-1 gap-x-6 sm:grid-cols-2 md:grid-cols-4' : ''}`}
          >
            {list.map((field) => {
              const fact = byKey.get(field.key)
              return (
                <Row
                  key={field.key}
                  label={field.label || names.label(field.key)}
                  hint={field.help || undefined}
                  muted={!fact}
                  stacked={twoUp}
                >
                  {fieldValue(field, fact)}
                  {fact && fact.source !== '' && (
                    <span className="text-text-muted ml-1.5 text-[0.7rem]">
                      · {names.source(fact.source)}
                    </span>
                  )}
                </Row>
              )
            })}
          </dl>
        </div>
      ))}
    </PanelCard>
  )
}

/** The backend's labels and source names for the details fields (plain words made from the key until they arrive). */
function useFieldNames(): Names {
  const detailFields = useDetailFields()
  return useMemo<Names>(() => {
    if (!detailFields) return PLAIN_NAMES
    const labels = new Map(detailFields.fields.map((f) => [f.key, f.label]))
    return {
      label: (key) => labels.get(key) || plainName(key),
      source: (key) => detailFields.sources[key] || key,
      fields: detailFields,
    }
  }, [detailFields])
}

/**
 * **Stock & details of one variant**, drawn in the Variants tab under the chosen variant's details: Sage
 * stock figures, then the case / pack / pallet details and purchasing in the backend's groups, and what is
 * still empty. The variant is found in `GET /products/{id}/operations` (the same cached answer as the
 * Stock & deliveries tab) by its id, else its SKU.
 */
export function VariantStockSection({
  productId,
  shop,
  variantId,
  sku,
}: {
  productId: string
  shop?: string
  variantId: string
  sku?: string | null
}) {
  const operations = useProductOperations(productId, shop)
  const names = useFieldNames()
  const data = operations.data
  const variant =
    data?.variants.find(
      (candidate) => candidate.id !== '' && candidate.id === variantId,
    ) ?? (sku ? data?.variants.find((candidate) => candidate.sku === sku) : undefined)

  const { canManage } = useAccess('products')
  const missingCount = variant ? missingInCard(variant, names.fields).length : 0

  const header = (
    <>
      {data?.sageDataAsOf && (
        <span className="text-text-muted ml-auto text-[0.72rem] font-normal">
          Sage data as of {dayText(data.sageDataAsOf)}
        </span>
      )}
      {variant && missingCount > 0 && (
        <span className="border-warning/40 bg-warning-bg text-warning inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[0.72rem] font-bold">
          <AlertTriangleIcon width={13} height={13} />
          {missingCount} to fill in
        </span>
      )}
      {variant && missingCount === 0 && (
        <span className="border-accent/40 bg-accent-tint text-accent inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[0.72rem] font-bold">
          <CheckCircleIcon width={13} height={13} />
          All details filled in
        </span>
      )}
    </>
  )

  // Loading, a failure or a variant Sage doesn't have: one full-width card says so.
  if (!variant) {
    return (
      <div role="region" aria-label="Stock and details">
        <DetailSection
          title="Stock & details"
          icon={LayersIcon}
          tinted
          compact
          titleExtra={header}
        >
          {operations.isPending ? (
            <div
              aria-hidden="true"
              className="bg-surface h-24 animate-pulse rounded-lg"
            />
          ) : operations.error ? (
            <p className="text-text-muted m-0 flex flex-wrap items-center gap-2 text-[0.85rem]">
              <AlertTriangleIcon width={16} height={16} className="text-danger" />
              Couldn&apos;t load stock details: {operations.error}
              <button
                type="button"
                onClick={operations.retry}
                className="border-border bg-bg hover:border-accent cursor-pointer rounded-lg border px-2.5 py-1 text-[0.78rem] font-semibold"
              >
                Try again
              </button>
            </p>
          ) : (
            <p className="text-text-muted m-0 text-[0.85rem]">
              This variant was not found in Sage, so there is no stock information for it
              yet.
            </p>
          )}
        </DetailSection>
      </div>
    )
  }

  // The backend's field list is here: one unified, editable panel (its header carries the timestamp,
  // the "to fill in" badge and the one Edit).
  if (names.fields) {
    return (
      <div role="region" aria-label="Stock and details">
        <VariantDetailGroups
          productId={productId}
          shop={shop}
          variant={variant}
          fields={names.fields}
          canManage={canManage}
          sourceName={names.source}
          header={header}
        />
      </div>
    )
  }
  // Until it arrives (or if it fails) the values are listed as plain facts.
  return (
    <div role="region" aria-label="Stock and details">
      <DetailSection
        title="Stock & details"
        icon={LayersIcon}
        tinted
        compact
        titleExtra={header}
      >
        <Facts
          title="Details"
          icon={LayersIcon}
          facts={variant.details.filter((f) => !SHOWN_ELSEWHERE.has(f.key))}
          names={names}
        />
      </DetailSection>
    </div>
  )
}

const SUPPLIER_KEYS: ReadonlySet<string> = new Set(['supplier', 'supplier_code'])

/**
 * One variant's purchasing facts (costs, last order…) in the backend's groups, as the Stock & details card
 * draws them — without the supplier, which the Suppliers & costs tab shows in a card of its own.
 */
export function PurchasingFacts({ variant }: { variant: OperationsVariant }) {
  const names = useFieldNames()
  const facts = variant.purchasing.filter((fact) => !SUPPLIER_KEYS.has(fact.key))
  return names.fields ? (
    <GroupedFacts
      title="Purchasing"
      icon={ShoppingCartIcon}
      section="purchasing"
      facts={facts}
      fields={names.fields}
      names={names}
      hide={SUPPLIER_KEYS}
      twoUp
    />
  ) : (
    <Facts title="Purchasing" icon={ShoppingCartIcon} facts={facts} names={names} />
  )
}

/**
 * The chosen variant's Sage stock as figure cards (In stock, Allocated, Free, On order, Next delivery and,
 * when Sage has one, Reorder level), drawn at the top of the Variants tab. Same cached answer as the
 * Stock & details card; a dash until it arrives or when the variant is not in Sage.
 */
export function VariantKpis({
  productId,
  shop,
  variantId,
  sku,
}: {
  productId: string
  shop?: string
  variantId: string
  sku?: string | null
}) {
  const operations = useProductOperations(productId, shop)
  const data = operations.data
  const variant =
    data?.variants.find(
      (candidate) => candidate.id !== '' && candidate.id === variantId,
    ) ?? (sku ? data?.variants.find((candidate) => candidate.sku === sku) : undefined)
  const items: Kpi[] = [
    {
      label: 'In stock',
      value: figure(variant?.inStock ?? null),
      icon: CheckCircleIcon,
      tone: 'good',
      info: 'Units in the warehouse now, as recorded in Sage.',
    },
    {
      label: 'Allocated',
      value: figure(variant?.allocated ?? null),
      icon: ClockIcon,
      info: 'Units already promised to customer orders and not yet sent.',
    },
    {
      label: 'Free to sell',
      value: figure(variant?.free ?? null),
      icon: BoxesIcon,
      info: 'In stock minus allocated: what is still available for new orders.',
    },
    {
      label: 'On order',
      value: figure(variant?.onOrder ?? null),
      icon: TruckIcon,
      info: 'Units ordered from suppliers that have not arrived yet.',
    },
    {
      label: 'Website stock',
      value: figure(variant?.website ?? null),
      icon: StoreIcon,
      info: 'Units the website (Shopify) currently offers for sale.',
    },
    {
      label: 'Next delivery',
      value: variant
        ? variant.nextDelivery === ''
          ? 'None due'
          : dayText(variant.nextDelivery)
        : '—',
      icon: TruckIcon,
      info: 'The earliest date a supplier delivery is expected.',
    },
  ]
  if (variant && variant.reorderLevel !== null) {
    items.push({
      label: 'Reorder level',
      value: figure(variant.reorderLevel),
      icon: AlertTriangleIcon,
      tone: (variant.free ?? Infinity) <= variant.reorderLevel ? 'warning' : 'default',
      info: 'When free stock falls to this number, it is time to order more.',
    })
  }
  return <KpiCards items={items} compact />
}
