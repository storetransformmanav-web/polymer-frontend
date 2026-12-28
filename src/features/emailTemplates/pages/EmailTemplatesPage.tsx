import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ConfirmCancelDialog } from '../../../components/ui/ConfirmCancelDialog.tsx'
import { MailIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { UnsavedChangesGuard } from '../../../components/ui/UnsavedChangesGuard.tsx'
import { EmailLogPanel } from '../components/EmailLogPanel.tsx'
import { TemplateEditor } from '../components/TemplateEditor.tsx'
import { LIST_PATH, TemplateList } from '../components/TemplateList.tsx'
import { useEmailTemplates } from '../hooks/useEmailTemplates.ts'

/** `/hrms/email-templates/log` is the Email log tab, not an email. */
const LOG_KEY = 'log'

const emailPath = (key: string) => `${LIST_PATH}/${encodeURIComponent(key)}`

/**
 * HRMS → Email templates, for administrators and HR: the emails the backend sends, and the wording
 * of each. `/hrms/email-templates/<key>` is one email, opened in this page as a tab of its own (the
 * list and the other tabs stay mounted, hidden, so what was typed is kept).
 */
export function EmailTemplatesPage() {
  const address = useParams()['*'] ?? ''
  const isLog = address === LOG_KEY
  // The key of the email on screen; empty on the list and on the Email log.
  const key = isLog ? '' : address
  const navigate = useNavigate()
  const list = useEmailTemplates()
  const [tabs, setTabs] = useState<string[]>([])
  const [dirty, setDirty] = useState<string[]>([])
  /** The tabs waiting for "close and lose the changes?". */
  const [closing, setClosing] = useState<string[] | null>(null)

  // A tab is opened when the address arrives at an email, not whenever its tab is missing: closing
  // a tab removes it a moment before the address leaves it.
  const [logSeen, setLogSeen] = useState(false)
  if (isLog && !logSeen) setLogSeen(true)
  const [lastKey, setLastKey] = useState('')
  if (key !== lastKey) {
    setLastKey(key)
    if (key && !tabs.includes(key)) setTabs([...tabs, key])
  }

  const onDirtyChange = useCallback((id: string, isDirty: boolean) => {
    setDirty((now) => {
      if (now.includes(id) === isDirty) return now
      return isDirty ? [...now, id] : now.filter((other) => other !== id)
    })
  }, [])

  const names = new Map(
    list.data?.groups.flatMap((group) =>
      group.items.map((item) => [item.key, item.name]),
    ),
  )

  function close(ids: string[]) {
    const left = tabs.filter((id) => !ids.includes(id))
    setTabs(left)
    setClosing(null)
    if (!ids.includes(key)) return
    // The neighbour of the tab that was on screen, else the list.
    const next = left[Math.min(tabs.indexOf(key), left.length - 1)]
    void navigate(next ? emailPath(next) : LIST_PATH)
  }

  function askToClose(ids: string[]) {
    if (ids.some((id) => dirty.includes(id))) setClosing(ids)
    else close(ids)
  }

  return (
    <div className="relative flex flex-col lg:min-h-0 lg:flex-1">
      <div className="@container flex w-full flex-col gap-3 text-[0.85rem] lg:min-h-0 lg:flex-1">
        <OpenTabsBar
          tabs={tabs.map((id) => ({ id, label: names.get(id) ?? id }))}
          activeId={key || null}
          navLabel="Open emails"
          listLabel="All Templates"
          kind="Email"
          historyLabel="Opened emails"
          icon={MailIcon}
          onShowList={() => void navigate(LIST_PATH)}
          onSelect={(id) => void navigate(emailPath(id))}
          onClose={(id) => askToClose([id])}
          onClear={() => askToClose(tabs)}
        />

        {!key && (
          <div
            role="tablist"
            aria-label="Email management"
            className="border-border-strong flex gap-1 border-b"
          >
            {(
              [
                [false, 'Email templates', LIST_PATH],
                [true, 'Email log', `${LIST_PATH}/${LOG_KEY}`],
              ] as const
            ).map(([log, label, path]) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={isLog === log}
                onClick={() => void navigate(path)}
                className={`-mb-px cursor-pointer border-0 border-b-[3px] bg-transparent px-4 py-2.5 text-[0.85rem] font-bold transition-colors ${
                  isLog === log
                    ? 'border-accent text-accent'
                    : 'text-text-muted hover:text-text border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div
          className={key || isLog ? 'hidden' : 'flex flex-col gap-3 lg:min-h-0 lg:flex-1'}
        >
          <TemplateList visible={!key && !isLog} />
        </div>
        {logSeen && (
          <div className={isLog ? 'flex flex-col lg:min-h-0 lg:flex-1' : 'hidden'}>
            <EmailLogPanel visible={isLog} />
          </div>
        )}
        {tabs.map((id) => (
          <TemplateEditor
            key={id}
            templateKey={id}
            active={id === key}
            onDirtyChange={onDirtyChange}
          />
        ))}
      </div>

      {/* One guard for the page (the router takes only one): leaving it loses the open changes. */}
      <UnsavedChangesGuard
        when={dirty.length > 0}
        lose="your unsaved email changes"
        within={LIST_PATH}
      />
      {closing && (
        <ConfirmCancelDialog
          title="Close without saving?"
          question=""
          detail="You will lose your unsaved email changes."
          confirmLabel="Yes, close"
          onConfirm={() => close(closing)}
          onKeep={() => setClosing(null)}
        />
      )}
    </div>
  )
}
