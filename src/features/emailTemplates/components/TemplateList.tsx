import { createElement, useState } from 'react'
import { Link } from 'react-router-dom'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  BellIcon,
  CalendarCheckIcon,
  CalendarIcon,
  CalendarXIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  DatabaseIcon,
  FileTextIcon,
  LockIcon,
  MailIcon,
  PencilIcon,
  SearchIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  UsersIcon,
  XCircleIcon,
} from '../../../components/ui/icons.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { EmailTemplateSummary } from '../../../lib/api/emailTemplates.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { useEmailTemplates, useEmailWrite } from '../hooks/useEmailTemplates.ts'
import { editedLabel } from '../utils/draft.ts'
import {
  ConfirmEmailDialog,
  ListSwitch,
  LoadError,
  NotReady,
  Skeleton,
} from './shared.tsx'
import { CARD } from './styles.ts'

const TABS = [
  ['all', 'All templates'],
  ['staff', 'Staff'],
  ['admin', 'Admin & HR'],
] as const

export const LIST_PATH = '/hrms/email-templates'

/** A picture for an email, guessed from its key and name; an envelope when nothing matches. */
const ICONS: [RegExp, typeof MailIcon][] = [
  [/salary|pay/, DatabaseIcon],
  [/welcome|new user/, UserPlusIcon],
  [/pin/, LockIcon],
  [/otp|login code|verif/, ShieldCheckIcon],
  [/remind/, BellIcon],
  [/reject/, CalendarXIcon],
  [/cancel/, XCircleIcon],
  [/approv/, CalendarCheckIcon],
  [/new.leave/, FileTextIcon],
  [/missing|check.?in/, ClockIcon],
  [/leave|attendance/, CalendarIcon],
]

const iconFor = (item: EmailTemplateSummary) => {
  const words = `${item.key} ${item.name}`.toLowerCase().replaceAll('_', ' ')
  return ICONS.find(([pattern]) => pattern.test(words))?.[1] ?? MailIcon
}

const STATE_PILL =
  'border-accent/20 bg-accent-tint text-accent inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[0.82rem] font-bold'

function TemplateCard({
  item,
  disabled,
  onSwitch,
}: {
  item: EmailTemplateSummary
  disabled: boolean
  onSwitch: () => void
}) {
  const path = `${LIST_PATH}/${encodeURIComponent(item.key)}`
  const edited = editedLabel(item)
  return (
    <li className="border-border bg-bg hover:border-accent/60 flex min-w-0 flex-col gap-2.5 rounded-[12px] border p-3 shadow-xs transition-colors">
      <div className="flex flex-1 items-start gap-3">
        <span className="bg-accent-tint text-accent grid h-11 w-11 shrink-0 place-items-center rounded-[10px]">
          {createElement(iconFor(item), { width: 22, height: 22 })}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              to={path}
              className="text-text hover:text-accent text-[0.9rem] font-bold break-words hover:underline"
            >
              {item.name}
            </Link>
            {edited && (
              <span
                title={edited}
                className="bg-violet-bg text-violet rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold"
              >
                Edited
              </span>
            )}
          </div>
          <p
            title={item.who ? `To: ${item.who}` : undefined}
            className="text-text-muted m-0 text-[0.76rem]"
          >
            {item.when}
          </p>
        </div>
        <ListSwitch template={item} disabled={disabled} onChange={onSwitch} />
        <Link
          to={path}
          aria-label={`Edit ${item.name}`}
          title="Edit"
          className={`${ROW_ACTION} ring-border-strong shrink-0 ring-1 ring-inset`}
        >
          <PencilIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
        </Link>
      </div>
      <p className="border-border m-0 flex items-center gap-2.5 border-t px-1 pt-2.5 text-[0.76rem]">
        <MailIcon width={15} height={15} className="text-accent shrink-0" />
        <span className="min-w-0 truncate" title={item.subject}>
          {item.subject}
        </span>
      </p>
    </li>
  )
}

export function TemplateList({ visible }: { visible: boolean }) {
  const list = useEmailTemplates()
  const write = useEmailWrite()
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('all')
  const [asking, setAsking] = useState<EmailTemplateSummary | null>(null)
  const [message, setMessage] = useState('')
  const [folded, setFolded] = useState<string[]>([])

  const ready = list.data?.ready !== false
  const words = search.trim().toLowerCase()
  const all = list.data?.groups ?? []
  const count = (id: string) =>
    all
      .filter((group) => id === 'all' || group.id === id)
      .reduce((total, group) => total + group.items.length, 0)
  const groups = all
    .filter((group) => tab === 'all' || group.id === tab)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        `${item.name} ${item.subject} ${item.title}`.toLowerCase().includes(words),
      ),
    }))
    .filter((group) => group.items.length > 0)

  function ask(item: EmailTemplateSummary) {
    write.reset()
    setMessage('')
    setAsking(item)
  }

  function switchEmail(item: EmailTemplateSummary) {
    const next = !item.enabled
    write.mutate(
      { kind: 'update', key: item.key, body: { [item.switchField]: next } },
      {
        onSuccess: (answer) => {
          setAsking(null)
          setMessage(answer.message || `“${item.name}” switched ${next ? 'on' : 'off'}.`)
        },
      },
    )
  }

  return (
    <>
      <HeaderRefresh
        visible={visible}
        refreshing={list.isFetching}
        onRefresh={() => void list.refetch()}
      />
      {!ready && <NotReady message={list.data?.message} />}
      {message && <FormMessage tone="success">{message}</FormMessage>}
      {list.isError && (
        <LoadError
          error={toUserMessage(list.error)}
          onRetry={() => void list.refetch()}
        />
      )}

      <header className="border-border flex flex-wrap items-center gap-3 border-b pb-3">
        <span className="bg-accent-tint text-accent border-accent/20 grid h-12 w-12 shrink-0 place-items-center rounded-[12px] border">
          <MailIcon width={26} height={26} />
        </span>
        {/* <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-text m-0 text-[1.4rem] leading-tight font-bold">
            Email Templates
          </h1>
          <p className="text-text m-0 text-[0.85rem]">
            Manage the emails the system sends to staff, and to admins &amp; HR.
          </p>
        </div> */}
        {list.data?.configured !== undefined && list.data.configured !== null && (
          <span
            className={
              list.data.configured
                ? STATE_PILL
                : `${STATE_PILL} !bg-warning-bg !text-warning`
            }
          >
            <CheckCircleIcon width={16} height={16} />
            {list.data.configured ? 'Email configured' : 'Email not configured'}
          </span>
        )}
        {list.data && ready && (
          <span className={STATE_PILL}>
            <CheckCircleIcon width={16} height={16} />
            Ready
          </span>
        )}
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Who gets it" className="flex flex-wrap gap-2">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`text-text inline-flex h-10 cursor-pointer items-center gap-3 rounded-[10px] border px-4 text-[0.82rem] font-bold transition-colors ${
                tab === id
                  ? 'bg-accent-tint border-accent/20 border-b-accent border-b-2'
                  : 'bg-bg border-border hover:border-accent'
              }`}
            >
              {label}
              <span className="bg-accent-tint rounded-full px-2.5 py-0.5 text-[0.74rem]">
                {count(id)}
              </span>
            </button>
          ))}
        </div>
        <label className="border-border-strong bg-bg focus-within:border-accent flex h-10 w-full items-center gap-2 rounded-[10px] border px-3 sm:w-80">
          <SearchIcon width={16} height={16} className="text-text-muted shrink-0" />
          <span className="sr-only">Search emails</span>
          <input
            value={search}
            maxLength={MAX_TEXT}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search templates..."
            className="text-text min-w-0 flex-1 border-none bg-transparent text-[0.85rem] outline-none"
          />
        </label>
      </div>

      {list.isPending ? (
        <Skeleton label="Loading email templates…" />
      ) : !list.data ? null : groups.length === 0 ? (
        ready && (
          <p className={`${CARD} text-text-muted m-0 p-8 text-center`}>
            No email matches your search.
          </p>
        )
      ) : (
        // The sections take the height that is left and scroll inside it.
        <div className="@container relative flex flex-col gap-3 *:shrink-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {groups.map((group) => {
            // A search opens every section, so a match is never hidden in a folded one.
            const open = words !== '' || !folded.includes(group.id)
            return (
              <section
                key={group.id}
                aria-label={group.label}
                className="border-border bg-bg overflow-clip rounded-[14px] border"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    setFolded((now) =>
                      now.includes(group.id)
                        ? now.filter((id) => id !== group.id)
                        : [...now, group.id],
                    )
                  }
                  className="bg-accent-tint/60 hover:bg-accent-tint text-text flex w-full cursor-pointer items-center gap-3 border-none px-4 py-3 text-left"
                >
                  <UsersIcon width={24} height={24} className="text-accent" />
                  <h2 className="m-0 text-[1.05rem] font-bold">{group.label}</h2>
                  <span className="bg-accent-tint rounded-full px-3 py-0.5 text-[0.74rem] font-bold">
                    {group.items.length}{' '}
                    {group.items.length === 1 ? 'template' : 'templates'}
                  </span>
                  <ChevronDownIcon
                    width={18}
                    height={18}
                    className={`ml-auto transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                {open && (
                  <ul className="m-0 grid list-none gap-3 p-3 @[44rem]:grid-cols-2 @[66rem]:grid-cols-3">
                    {group.items.map((item) => (
                      <TemplateCard
                        key={item.key}
                        item={item}
                        disabled={!ready || write.isPending}
                        onSwitch={() => ask(item)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      {asking && (
        <ConfirmEmailDialog
          title={`Switch ${asking.enabled ? 'off' : 'on'} “${asking.name}”?`}
          confirmLabel="Yes, update"
          busy={write.isPending}
          error={write.isError ? toUserMessage(write.error) : null}
          onConfirm={() => switchEmail(asking)}
          onClose={() => setAsking(null)}
        >
          {asking.enabled
            ? 'This email will no longer be sent.'
            : 'This email will be sent again.'}
        </ConfirmEmailDialog>
      )}
    </>
  )
}
