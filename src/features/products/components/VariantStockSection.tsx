import { useMemo, useState } from 'react'
import { DETAIL_CARD as CARD } from '../../../components/ui/DetailSection.tsx'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
} from '../../../components/ui/icons.tsx'
import { plainName } from '../../../lib/api/productOperations.ts'
import type {
  DetailField,
  DetailFields,
  MissingReason,
  OperationsFact,
  OperationsVariant,
} from '../../../lib/api/productOperations.ts'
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

function Facts({
  title,
  facts,
  names,
}: {
  title: string
  facts: OperationsFact[]
  names: Names
}) {
  return (
    <section className="border-border bg-bg rounded-xl border p-3.5">
      <h5 className="text-text-muted m-0 mb-2 text-[0.7rem] font-bold tracking-wider uppercase">
        {title}
      </h5>
      {facts.length === 0 ? (
        <p className="text-text-muted text-[0.82rem]">Nothing recorded.</p>
      ) : (
        <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-2.5 text-[0.83rem]">
          {facts.map((fact) => (
            <div key={fact.key} className="min-w-0">
              <dt className="text-text-muted text-[0.7rem] font-bold uppercase">
                {names.label(fact.key)}
              </dt>
              <dd className="text-text m-0 break-words">
                {fact.value}
                {fact.source !== '' && (
                  <span className="text-text-muted ml-1.5 text-[0.7rem]">
                    · from {names.source(fact.source)}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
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
  section,
  facts,
  fields,
  names,
}: {
  title: string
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
    <section className="border-border bg-bg rounded-xl border p-3.5">
      <h5 className="text-text-muted m-0 mb-2 text-[0.7rem] font-bold tracking-wider uppercase">
        {title}
      </h5>
      <div className="flex flex-col gap-3.5">
        {groups.map(({ group, list }) => (
          <div key={group.key}>
            <p className="text-accent m-0 mb-1.5 text-[0.75rem] font-bold">
              {group.label}
            </p>
            <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-2.5 text-[0.83rem]">
              {list.map((field) => {
                const fact = byKey.get(field.key)
                return (
                  <div
                    key={field.key}
                    className="min-w-0"
                    title={field.help || undefined}
                  >
                    <dt className="text-text-muted text-[0.7rem] font-bold uppercase">
                      {field.label || names.label(field.key)}
                    </dt>
                    <dd
                      className={`m-0 break-words ${fact ? 'text-text' : 'text-text-muted'}`}
                    >
                      {fieldValue(field, fact)}
                      {fact && fact.source !== '' && (
                        <span className="text-text-muted ml-1.5 text-[0.7rem]">
                          · {names.source(fact.source)}
                        </span>
                      )}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * What is still empty, grouped by the backend's own reason text ("Not in Sage: …", "Only kept in the CRM:
 * staff enter it here."). A field the backend lists without a reason goes in a last group of its own.
 */
function MissingBlock({ variant, names }: { variant: OperationsVariant; names: Names }) {
  const groups = new Map<string, string[]>()
  const reasoned = new Set<string>()
  const add = (reason: MissingReason) => {
    reasoned.add(reason.field)
    const list = groups.get(reason.message) ?? []
    list.push(names.label(reason.field))
    groups.set(reason.message, list)
  }
  variant.missingReasons.forEach(add)
  const noReason = variant.missing
    .filter((key) => !reasoned.has(key))
    .map((key) => names.label(key))
  const chip =
    'border-warning/40 bg-warning-bg text-text rounded-full border px-2.5 py-0.5 text-[0.72rem] font-semibold'
  return (
    <div className="border-warning/40 bg-warning-bg/40 border text-[0.8rem]">
      <p className="text-warning border-warning/30 m-0 border-b px-3 py-2.5 text-[0.85rem] font-bold">
        Still to fill in ({variant.missing.length})
      </p>
      <div className="flex flex-col gap-2 p-2.5">
        {[...groups.entries()].map(([message, fields]) => (
          <div
            key={message}
            className="border-border bg-surface flex flex-col gap-2 border p-2.5"
          >
            <p className="m-0 flex items-start gap-2 leading-snug">
              <span
                aria-hidden="true"
                className="bg-warning mt-1.5 h-2 w-2 shrink-0 rounded-full"
              />
              <span className="flex-1">{message}</span>
              <span className="border-border rounded-full border px-2 text-[0.7rem] font-bold">
                {fields.length}
              </span>
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {fields.map((field) => (
                <li key={field} className={chip}>
                  {field}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {noReason.length > 0 && (
          <div className="border-border bg-surface border p-2.5">
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {noReason.map((field) => (
                <li key={field} className={chip}>
                  {field}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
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

  const cells: { label: string; value: string; tone?: string }[] = variant
    ? [
        { label: 'In stock', value: figure(variant.inStock) },
        { label: 'Allocated', value: figure(variant.allocated) },
        { label: 'Free', value: figure(variant.free), tone: 'text-accent' },
        { label: 'On order', value: figure(variant.onOrder) },
        { label: 'Next delivery', value: dayText(variant.nextDelivery) },
      ]
    : []

  return (
    <section aria-label="Stock and details" className={CARD}>
      <div className="border-border-strong flex flex-wrap items-center gap-2 border-b px-4 py-3">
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
              <dl className="m-0 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                {cells.map((cell) => (
                  <div
                    key={cell.label}
                    className="border-border-strong bg-accent-tint/30 flex flex-col gap-0.5 rounded-xl border px-3 py-2"
                  >
                    <dt className="text-text-muted text-[0.65rem] font-bold uppercase">
                      {cell.label}
                    </dt>
                    <dd
                      className={`m-0 text-[1.05rem] font-bold tabular-nums ${cell.tone ?? ''}`}
                    >
                      {cell.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {variant.reorderLevel !== null && (
                <p className="text-text-muted m-0 text-[0.8rem]">
                  Reorder level:{' '}
                  <strong className="text-text">{figure(variant.reorderLevel)}</strong>
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
                {names.fields ? (
                  <>
                    <GroupedFacts
                      title="Details"
                      section="details"
                      facts={variant.details}
                      fields={names.fields}
                      names={names}
                    />
                    <GroupedFacts
                      title="Purchasing"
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
                      facts={variant.details.filter((f) => !SHOWN_ELSEWHERE.has(f.key))}
                      names={names}
                    />
                    <Facts title="Purchasing" facts={variant.purchasing} names={names} />
                  </>
                )}
              </div>
              {variant.missing.length > 0 && (
                <MissingBlock variant={variant} names={names} />
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}
