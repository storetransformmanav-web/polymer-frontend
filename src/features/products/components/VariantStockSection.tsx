import { useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { DETAIL_CARD as CARD } from '../../../components/ui/DetailSection.tsx'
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
  ChevronDownIcon,
} from '../../../components/ui/icons.tsx'
import { plainName } from '../../../lib/api/productOperations.ts'
import type {
  DetailField,
  DetailFields,
  OperationsFact,
} from '../../../lib/api/productOperations.ts'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { useDetailFields, useProductOperations } from '../hooks/useProductOperations.ts'
import { dayText, figure, SHOWN_ELSEWHERE } from '../utils/operationsFormat.ts'

/** A field's readable name and a source's label: the backend's own when known, else made from the key. */
export interface Names {
  label: (key: string) => string
  source: (key: string) => string
  /** The backend's field list; null until it answers (or if it fails). */
  fields: DetailFields | null
}
const PLAIN_NAMES: Names = { label: plainName, source: (key) => key, fields: null }

/** A bordered card with a tinted header (icon + title), used for Details and Purchasing. */
function PanelCard({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: ComponentType<IconProps>
  children: ReactNode
}) {
  return (
    <section className="border-border overflow-hidden rounded-xl border">
      <h4 className="border-border bg-accent-tint/50 text-text m-0 flex items-center gap-2 border-b px-4 py-2.5 text-[0.92rem] font-bold">
        <Icon width={17} height={17} className="text-accent shrink-0" />
        {title}
      </h4>
      <div className="bg-bg px-4 py-2">{children}</div>
    </section>
  )
}

/** A label on the left and its value on the right, with a thin line under it. */
function Row({
  label,
  hint,
  children,
  muted = false,
}: {
  label: string
  hint?: string
  children: ReactNode
  muted?: boolean
}) {
  return (
    <div
      title={hint}
      className="border-border grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3 border-b py-2 text-[0.84rem] last:border-b-0"
    >
      <dt className="text-text-muted m-0 text-[0.72rem] font-bold tracking-wide uppercase">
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

/** A value the way the backend describes it: a choice by its label, a number with its unit. */
function fieldValue(field: DetailField, fact: OperationsFact | undefined): string {
  if (!fact) return '—'
  const choice = field.choices.find((c) => c.value === fact.value)
  if (choice?.label) return choice.label
  const unit = field.unit && field.type !== 'money' ? ` ${field.unit}` : ''
  const money = field.type === 'money' && field.unit === 'GBP' ? '£' : ''
  return `${money}${fact.value}${unit}`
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
}: {
  title: string
  icon: ComponentType<IconProps>
  section: 'details' | 'purchasing'
  facts: OperationsFact[]
  fields: DetailFields
  names: Names
}) {
  const byKey = new Map(facts.map((fact) => [fact.key, fact]))
  const groups = fields.groups
    .filter((group) => group.section === section)
    .map((group) => ({
      group,
      list: fields.fields.filter(
        (f) =>
          !SHOWN_ELSEWHERE.has(f.key) &&
          f.section === section &&
          f.group === group.key &&
          (fields.canSeeCosts || !f.costs),
      ),
    }))
    .filter(({ list }) => list.length > 0)
  return (
    <PanelCard title={title} icon={icon}>
      {groups.map(({ group, list }) => (
        <div key={group.key} className="mb-1 last:mb-0">
          <p className="text-accent m-0 pt-2 pb-0.5 text-[0.74rem] font-bold">
            {group.label}
          </p>
          <dl className="m-0">
            {list.map((field) => {
              const fact = byKey.get(field.key)
              return (
                <Row
                  key={field.key}
                  label={field.label || names.label(field.key)}
                  hint={field.help || undefined}
                  muted={!fact}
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
  const [open, setOpen] = useState(true)
  const data = operations.data
  const variant =
    data?.variants.find(
      (candidate) => candidate.id !== '' && candidate.id === variantId,
    ) ?? (sku ? data?.variants.find((candidate) => candidate.sku === sku) : undefined)

  return (
    <section aria-label="Stock and details" className={CARD}>
      <div className="border-border-strong bg-accent-tint/40 flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <h3 className="m-0 flex-1 text-[0.95rem] font-semibold">Stock &amp; details</h3>
        {data?.sageDataAsOf && (
          <span className="border-border bg-bg text-text-muted px-2.5 py-1 text-[0.72rem]">
            Sage data as of {dayText(data.sageDataAsOf)}
          </span>
        )}
        {variant && variant.missing.length > 0 && (
          <span className="border-warning/40 bg-warning-bg text-warning inline-flex items-center gap-1.5 border px-2.5 py-1 text-[0.72rem] font-bold">
            <AlertTriangleIcon width={13} height={13} />
            {variant.missing.length} to fill in
          </span>
        )}
        {variant && variant.missing.length === 0 && (
          <span className="border-accent/40 bg-accent-tint text-accent inline-flex items-center gap-1.5 border px-2.5 py-1 text-[0.72rem] font-bold">
            <CheckCircleIcon width={13} height={13} />
            All details filled in
          </span>
        )}
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? 'Fold stock and details' : 'Open stock and details'}
          onClick={() => setOpen((current) => !current)}
          className="text-text-muted hover:text-text cursor-pointer border-none bg-transparent p-1"
        >
          <ChevronDownIcon
            width={16}
            height={16}
            className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-3.5 p-4">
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
          ) : !variant ? (
            <p className="text-text-muted m-0 text-[0.85rem]">
              This variant was not found in Sage, so there is no stock information for it
              yet.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                {names.fields ? (
                  <>
                    <GroupedFacts
                      title="Details"
                      icon={LayersIcon}
                      section="details"
                      facts={variant.details}
                      fields={names.fields}
                      names={names}
                    />
                    <GroupedFacts
                      title="Purchasing"
                      icon={ShoppingCartIcon}
                      section="purchasing"
                      facts={variant.purchasing}
                      fields={names.fields}
                      names={names}
                    />
                  </>
                ) : (
                  <>
                    <Facts
                      title="Details"
                      icon={LayersIcon}
                      facts={variant.details.filter((f) => !SHOWN_ELSEWHERE.has(f.key))}
                      names={names}
                    />
                    <Facts
                      title="Purchasing"
                      icon={ShoppingCartIcon}
                      facts={variant.purchasing}
                      names={names}
                    />
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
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
