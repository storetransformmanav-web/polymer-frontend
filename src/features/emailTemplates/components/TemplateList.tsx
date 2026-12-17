import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { MailIcon, PencilIcon, SearchIcon } from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { EmailTemplateSummary } from '../../../lib/api/emailTemplates.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { useEmailTemplates, useEmailWrite } from '../hooks/useEmailTemplates.ts'
import { editedLabel } from '../utils/draft.ts'
import {
  ConfirmEmailDialog,
  EmailSwitch,
  LoadError,
  NotReady,
  Skeleton,
} from './shared.tsx'
import { CARD, PILL, SEGMENTS, segment } from './styles.ts'

const TABS = [
  ['all', 'All emails'],
  ['staff', 'Staff'],
  ['admin', 'Admin & HR'],
] as const

export const LIST_PATH = '/hrms/email-templates'

const TH = 'px-3 py-2.5 font-bold'
const TD = 'px-3 py-2.5 align-middle'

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

  const shown = groups.reduce((total, group) => total + group.items.length, 0)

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
        <div role="group" aria-label="Who gets it" className={SEGMENTS}>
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
        // The card takes the height that is left; the rows scroll inside it, under the headings.
        <div className={`${CARD} flex flex-col lg:min-h-0 lg:flex-1`}>
          <div className="relative overflow-auto lg:min-h-0 lg:flex-1">
            <table className="w-full min-w-[22rem] table-fixed border-collapse text-left">
              <thead className="bg-table-head sticky top-0 z-[1]">
                <tr className="border-border-strong border-b text-[0.7rem] font-bold uppercase">
                  <th scope="col" className={TH}>
                    Email
                  </th>
                  <th scope="col" className={`${TH} hidden xl:table-cell`}>
                    Title and subject
                  </th>
                  <th scope="col" className={`${TH} hidden w-[18%] xl:table-cell`}>
                    Last change
                  </th>
                  <th scope="col" className={`${TH} w-24 text-center sm:w-32`}>
                    Send
                  </th>
                  <th scope="col" className={`${TH} w-16 text-center sm:w-24`}>
                    Actions
                  </th>
                </tr>
              </thead>
              {groups.map((group) => (
                <tbody key={group.id}>
                  <tr className="bg-accent-tint border-border border-b">
                    <th colSpan={5} scope="colgroup" className="px-3 py-2 text-[0.8rem]">
                      {group.label}
                      <span className="bg-bg ml-2 rounded-full px-2.5 text-[0.72rem]">
                        {group.items.length}
                      </span>
                    </th>
                  </tr>
                  {group.items.map((item) => (
                    <tr
                      key={item.key}
                      className="border-border hover:bg-accent-tint/60 border-b"
                    >
                      <td className={TD}>
                        <div className="flex items-center gap-3">
                          <span className="bg-accent-tint text-accent grid h-8 w-8 shrink-0 place-items-center rounded-lg">
                            <MailIcon width={15} height={15} />
                          </span>
                          <div className="min-w-0">
                            <Link
                              to={`${LIST_PATH}/${encodeURIComponent(item.key)}`}
                              className="text-text hover:text-accent font-bold hover:underline"
                            >
                              {item.name}
                            </Link>
                            <div className="text-text-muted text-[0.76rem]">
                              {item.when}
                            </div>
                            {item.who && (
                              <span className={`${PILL} text-accent`}>
                                To: {item.who}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className={`${TD} hidden xl:table-cell`}>
                        <div className="truncate font-bold" title={item.title}>
                          {item.title}
                        </div>
                        <div
                          className="text-text-muted truncate text-[0.76rem]"
                          title={item.subject}
                        >
                          {item.subject}
                        </div>
                      </td>
                      <td
                        className={`${TD} text-text-muted hidden text-[0.76rem] xl:table-cell`}
                      >
                        {editedLabel(item) || 'Original wording'}
                      </td>
                      <td className={`${TD} text-center`}>
                        <EmailSwitch
                          template={item}
                          disabled={!ready || write.isPending}
                          onChange={() => ask(item)}
                        />
                      </td>
                      <td className={TD}>
                        <div className={ROW_ACTIONS}>
                          <Link
                            to={`${LIST_PATH}/${encodeURIComponent(item.key)}`}
                            aria-label={`Edit ${item.name}`}
                            title="Edit"
                            className={ROW_ACTION}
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
              ))}
            </table>
          </div>
          <p className="bg-table-head border-border-strong text-text-muted m-0 shrink-0 border-t px-4 py-2.5 text-[0.8rem]">
            Showing {shown} {shown === 1 ? 'email' : 'emails'}
          </p>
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
