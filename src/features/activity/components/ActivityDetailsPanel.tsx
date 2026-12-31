import { useState, type ReactNode } from 'react'
import { PictureDialog } from './ChangedImages.tsx'
import type { ActivityItem } from '../../../lib/api/endpoints.ts'
import { changedImages, detailLines } from '../utils/format.ts'

const DASH = <span className="text-text-muted">—</span>

function Block({
  label,
  children,
  wide = false,
}: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div
      className={`border-border bg-bg flex min-w-0 flex-col gap-1 rounded-lg border px-3 py-2.5 ${
        wide ? 'sm:col-span-2 xl:col-span-4' : ''
      }`}
    >
      <span className="text-text-muted text-[0.66rem] font-bold tracking-wider uppercase">
        {label}
      </span>
      {children}
    </div>
  )
}

function Thumbs({ label, urls, tone }: { label: string; urls: string[]; tone: string }) {
  const [open, setOpen] = useState<string | null>(null)
  if (urls.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      <span className={`text-[0.72rem] font-semibold ${tone}`}>
        {label} ({urls.length})
      </span>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {urls.map((url, index) => (
          <li key={url}>
            <button
              type="button"
              onClick={() => setOpen(url)}
              aria-label={`View ${label.toLowerCase()} picture ${index + 1}`}
              className="focus-visible:outline-accent cursor-zoom-in rounded-md focus-visible:outline-2"
            >
              <img
                src={url}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="border-border bg-surface size-12 rounded-md border object-contain"
              />
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <PictureDialog
          title={`${label} picture`}
          url={open}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  )
}

const text = (value: string | null | undefined) =>
  value && value.trim() !== '' ? (
    <span className="text-[0.85rem] font-medium break-words">{value}</span>
  ) : (
    DASH
  )

/**
 * What an entry shows under its row (the accordion): the user's email, the record it touched
 * (type, id and name) and its details as readable lines. Empty values show a dash. All of it is
 * text from the API, never markup.
 */
export function ActivityDetailsPanel({ item, id }: { item: ActivityItem; id: string }) {
  const lines = detailLines(item.details)
  const images = changedImages(item.changes)
  const hasImages = images.added.length > 0 || images.removed.length > 0

  return (
    <div
      id={id}
      role="region"
      aria-label={`Details of activity ${item.id}`}
      className="bg-accent-tint/30 px-4 py-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Block label="Email">{text(item.user?.email)}</Block>
        <Block label="Entity type">{text(item.entity_type)}</Block>
        <Block label="Entity ID">{text(item.entity_id)}</Block>
        <Block label="Entity label">{text(item.entity_label)}</Block>
        {hasImages ? (
          <Block label="Images" wide>
            <Thumbs label="Added" urls={images.added} tone="text-success" />
            <Thumbs label="Removed" urls={images.removed} tone="text-danger" />
          </Block>
        ) : null}
        <Block label="Details" wide>
          {lines.length === 0 ? (
            DASH
          ) : (
            <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-[0.82rem]">
              {lines.map((line, index) => (
                <div key={index} className="contents">
                  <dt className="text-text-muted capitalize">{line.label}</dt>
                  <dd className="m-0 font-medium break-words">{line.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Block>
      </div>
    </div>
  )
}
