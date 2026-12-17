import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  MailIcon,
  PencilIcon,
  SearchIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { formatDateTime } from '../../../lib/format.ts'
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
import { CARD, SEGMENTS, segment } from './styles.ts'

const TABS = [
  ['all', 'All emails'],
  ['staff', 'Staff'],
  ['admin', 'Admin & HR'],
] as const

export const LIST_PATH = '/hrms/email-templates'

const TH =
  'bg-table-head border-border-strong sticky top-0 z-10 border-b px-3 py-2.5 font-bold'
const TD = 'border-border border-b px-3 py-2 align-middle'
// Which columns fit is decided by the list's own width, not the window's.
const MEDIUM = 'hidden @[44rem]:table-cell'
const WIDE = 'hidden @[62rem]:table-cell'

/** When an email's wording was last changed and by whom; a dash for the original wording. */
function Updated({ item }: { item: EmailTemplateSummary }) {
  const at = item.editedAt
  if (at && !Number.isNaN(Date.parse(at))) {
    return (
      <>
        <span className="block">{formatDateTime(at)}</span>
        {item.editedBy && <span className="block">by {item.editedBy}</span>}
      </>
    )
  }
  return <>{editedLabel(item) || '—'}</>
}

export function TemplateList({ visible }: { visible: boolean }) {
  const list = useEmailTemplates()
  const write = useEmailWrite()
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('all')
  const [asking, setAsking] = useState<EmailTemplateSummary | null>(null)
  const [message, setMessage] = useState('')

  const ready = list.data?.ready !== false
  const words = search.trim().toLowerCase()
  const groups = (list.data?.groups ?? [])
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

      <div className={`${CARD} flex flex-wrap items-center gap-3 p-3`}>
        <label className="border-border bg-surface focus-within:border-accent flex h-11 min-w-56 flex-1 items-center gap-2 rounded-lg border px-3">
          <SearchIcon width={16} height={16} className="text-text-muted shrink-0" />
          <span className="sr-only">Search emails</span>
          <input
            value={search}
            maxLength={MAX_TEXT}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, title or subject"
            className="text-text min-w-0 flex-1 border-none bg-transparent text-[0.9rem] outline-none"
          />
        </label>
        <div role="group" aria-label="Who gets it" className={`${SEGMENTS} h-11`}>
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={segment(tab === id)}
            >
              {label}
            </button>
          ))}
        </div>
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
        // The cards share the height that is left, and each scrolls its own rows (the page
        // only scrolls on a window too short for both).
        <div className="@container relative flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {groups.map((group) => (
            <section
              key={group.id}
              aria-label={group.label}
              className={`${CARD} flex flex-col overflow-clip rounded-xl lg:min-h-[10rem]`}
            >
              <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-3">
                <UsersIcon width={22} height={22} className="text-accent" />
                <h2 className="text-text m-0 text-[1rem] font-bold">{group.label}</h2>
                <span className="bg-accent-tint text-text rounded-full px-3 py-0.5 text-[0.72rem] font-bold">
                  {group.items.length}{' '}
                  {group.items.length === 1 ? 'template' : 'templates'}
                </span>
              </div>
              <div className="relative mx-2 mb-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                <table className="w-full table-fixed border-separate border-spacing-0 text-left">
                  <thead>
                    <tr className="text-[0.76rem]">
                      <th scope="col" className={`${TH} @[44rem]:w-[24%]`}>
                        Email template
                      </th>
                      <th scope="col" className={`${TH} ${MEDIUM} @[62rem]:w-[20%]`}>
                        When it’s sent
                      </th>
                      <th scope="col" className={`${TH} ${MEDIUM} @[62rem]:w-[14%]`}>
                        Sent to
                      </th>
                      <th scope="col" className={`${TH} ${WIDE}`}>
                        Subject
                      </th>
                      <th scope="col" className={`${TH} w-20 text-center`}>
                        Status
                      </th>
                      <th scope="col" className={`${TH} ${WIDE} w-36`}>
                        Updated
                      </th>
                      <th scope="col" className={`${TH} w-14`}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => (
                      <tr key={item.key} className="hover:bg-accent-tint/60">
                        <td className={TD}>
                          <div className="flex items-center gap-2.5">
                            <span className="bg-accent-tint text-accent grid h-8 w-8 shrink-0 place-items-center rounded-lg">
                              <MailIcon width={15} height={15} />
                            </span>
                            <div className="min-w-0">
                              <Link
                                to={`${LIST_PATH}/${encodeURIComponent(item.key)}`}
                                className="text-text hover:text-accent mr-2 text-[0.82rem] font-bold break-words hover:underline"
                              >
                                {item.name}
                              </Link>
                              {editedLabel(item) && (
                                <span className="bg-violet-bg text-violet inline-block rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold">
                                  Edited
                                </span>
                              )}
                              <div className="text-text-muted text-[0.74rem] @[44rem]:hidden">
                                {[item.when, item.who && `To: ${item.who}`]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className={`${TD} ${MEDIUM} text-[0.76rem]`}>{item.when}</td>
                        <td className={`${TD} ${MEDIUM} text-[0.76rem]`}>{item.who}</td>
                        <td className={`${TD} ${WIDE} text-[0.76rem] break-words`}>
                          {item.subject}
                        </td>
                        <td className={`${TD} text-center`}>
                          <ListSwitch
                            template={item}
                            disabled={!ready || write.isPending}
                            onChange={() => ask(item)}
                          />
                        </td>
                        <td className={`${TD} ${WIDE} text-[0.76rem]`}>
                          <Updated item={item} />
                        </td>
                        <td className={TD}>
                          <div className={ROW_ACTIONS}>
                            <Link
                              to={`${LIST_PATH}/${encodeURIComponent(item.key)}`}
                              aria-label={`Edit ${item.name}`}
                              title="Edit"
                              className={`${ROW_ACTION} ring-border-strong ring-1 ring-inset`}
                            >
                              <PencilIcon
                                width={ROW_ACTION_ICON}
                                height={ROW_ACTION_ICON}
                              />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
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
