import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Letter } from 'react-letter'
import { useNavigate } from 'react-router-dom'
import {
  DetailsHeader,
  HeaderBackButton,
  HeaderChip,
  HeaderTile,
} from '../../../components/ui/DetailsHeader.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  CalendarIcon,
  EyeIcon,
  LockIcon,
  MailIcon,
  PencilIcon,
  RefreshIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { EmailTemplate, EmailTemplateBody } from '../../../lib/api/emailTemplates.ts'
import { MAX_LONG_TEXT, MAX_TEXT } from '../../../lib/inputLimits.ts'
import {
  useEmailPreview,
  useEmailTemplate,
  useEmailWrite,
} from '../hooks/useEmailTemplates.ts'
import {
  changedFields,
  editedLabel,
  FIELD_LABELS,
  savedDraft,
  toBody,
  type Draft,
  type DraftField,
} from '../utils/draft.ts'
import {
  ConfirmEmailDialog,
  EmailSwitch,
  LoadError,
  NotReady,
  Skeleton,
} from './shared.tsx'
import { BUTTON, CARD, PRIMARY_BUTTON, SEGMENTS, segment } from './styles.ts'
import { LIST_PATH } from './TemplateList.tsx'

interface EditorProps {
  /** False while another tab or the list is on screen: the email stays mounted, hidden. */
  active: boolean
  onDirtyChange: (key: string, dirty: boolean) => void
}

export function TemplateEditor({
  templateKey,
  active,
  onDirtyChange,
}: EditorProps & { templateKey: string }) {
  const template = useEmailTemplate(templateKey)
  const navigate = useNavigate()

  return (
    <div
      className={
        active
          ? 'relative flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto'
          : 'hidden'
      }
    >
      <HeaderRefresh
        visible={active}
        refreshing={template.isFetching}
        onRefresh={() => void template.refetch()}
      />
      {template.isError && (
        <>
          <div className="self-start">
            <HeaderBackButton onClick={() => void navigate(LIST_PATH)} />
          </div>
          <LoadError
            error={toUserMessage(template.error)}
            onRetry={() => void template.refetch()}
          />
        </>
      )}
      {template.isPending ? (
        <Skeleton label="Loading the email…" />
      ) : (
        template.data && <Editor template={template.data} onDirtyChange={onDirtyChange} />
      )}
    </div>
  )
}

const IMAGE_SCHEMAS = ['http', 'https', 'mailto', 'data']

type Asking = 'save' | 'reset' | 'switch' | null

function Editor({
  template,
  onDirtyChange,
}: {
  template: EmailTemplate
  onDirtyChange: EditorProps['onDirtyChange']
}) {
  const navigate = useNavigate()
  const write = useEmailWrite()
  const [edits, setEdits] = useState<Partial<Draft>>({})
  const [previewed, setPreviewed] = useState<EmailTemplateBody | null>(null)
  const [phone, setPhone] = useState(false)
  const [asking, setAsking] = useState<Asking>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string }>()
  const focused = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const textBox = useRef<HTMLTextAreaElement | null>(null)

  const draft: Draft = { ...savedDraft(template), ...edits }
  const changed = changedFields(template, draft)
  const current = toBody(template, draft)
  // Until Preview is pressed it shows the saved wording.
  const sent = previewed ?? toBody(template, savedDraft(template))
  const preview = useEmailPreview(template.key, sent)
  const outOfDate = JSON.stringify(current) !== JSON.stringify(sent)
  const busy = write.isPending

  // The page asks before a tab with unsaved changes is closed or left.
  const dirty = changed.length > 0
  useEffect(() => {
    onDirtyChange(template.key, dirty)
    return () => onDirtyChange(template.key, false)
  }, [template.key, dirty, onDirtyChange])

  function set(field: DraftField, value: string) {
    setEdits((now) => ({ ...now, [field]: value }))
  }

  function showPreview() {
    if (outOfDate) setPreviewed(current)
    else void preview.refetch()
  }

  function insert(token: string) {
    const box = focused.current ?? textBox.current
    if (!box) return
    const start = box.selectionStart ?? box.value.length
    const end = box.selectionEnd ?? start
    set(box.name as DraftField, box.value.slice(0, start) + token + box.value.slice(end))
    requestAnimationFrame(() => {
      box.focus()
      box.setSelectionRange(start + token.length, start + token.length)
    })
  }

  function ask(next: Asking) {
    write.reset()
    setMessage(undefined)
    setAsking(next)
  }

  function confirm() {
    const key = template.key
    const done = (fallback: string) => (answer: { message: string }) => {
      setAsking(null)
      setMessage({ tone: 'success', text: answer.message || fallback })
    }
    if (asking === 'save') {
      write.mutate(
        { kind: 'update', key, body: toBody(template, draft, changed) },
        {
          onSuccess: (answer) => {
            setEdits({})
            setPreviewed(null)
            done('Saved.')(answer)
          },
        },
      )
    } else if (asking === 'reset') {
      write.mutate(
        { kind: 'reset', key },
        {
          onSuccess: (answer) => {
            setEdits({})
            setPreviewed(null)
            done('Back to the original wording.')(answer)
          },
        },
      )
    } else if (asking === 'switch') {
      write.mutate(
        { kind: 'update', key, body: { [template.switchField]: !template.enabled } },
        { onSuccess: done(`Switched ${template.enabled ? 'off' : 'on'}.`) },
      )
    }
  }

  function sendTest() {
    setMessage(undefined)
    write.mutate(
      { kind: 'test', key: template.key },
      {
        onSuccess: (answer) =>
          setMessage({
            tone: 'success',
            text: answer.message || 'A test email was sent to you.',
          }),
        onError: (error) => setMessage({ tone: 'error', text: toUserMessage(error) }),
      },
    )
  }

  function field(name: DraftField, label: string, rows = 0, hint = '') {
    const dirty = changed.includes(name)
    const props = {
      // Several emails can be open at once, so the id carries the email's key.
      id: `email-${template.key}-${name}`,
      name,
      value: draft[name],
      disabled: busy,
      onFocus: (event: { target: HTMLInputElement | HTMLTextAreaElement }) => {
        if (name !== 'sendTo') focused.current = event.target
      },
      onChange: (event: { target: { value: string } }) => set(name, event.target.value),
      className: `bg-bg text-text w-full rounded-lg border px-3 py-2 text-[0.85rem] ${
        dirty ? 'border-warning' : 'border-border-strong'
      }`,
    }
    return (
      <div className="flex flex-col gap-1">
        <div className="flex justify-between gap-2 text-[0.78rem] font-bold">
          <label htmlFor={props.id}>
            {label}
            {hint && <span className="text-text-muted font-normal"> · {hint}</span>}
          </label>
          {dirty && <span className="text-warning text-[0.72rem]">Changed</span>}
        </div>
        {rows ? (
          <textarea
            {...props}
            ref={name === 'text' ? textBox : undefined}
            rows={rows}
            maxLength={MAX_LONG_TEXT}
          />
        ) : (
          <input {...props} maxLength={MAX_TEXT} />
        )}
      </div>
    )
  }

  const edited = editedLabel(template)

  return (
    <>
      {!template.ready && <NotReady />}
      {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}

      <article className={`${CARD} flex flex-col rounded-xl lg:min-h-[32rem] lg:flex-1`}>
        <DetailsHeader
          className="shrink-0 p-3 sm:p-4"
          visual={
            <HeaderTile>
              <MailIcon width={26} height={26} />
            </HeaderTile>
          }
          title={template.name}
          chips={
            <>
              {template.when && (
                <HeaderChip icon={CalendarIcon} label="Sent">
                  {template.when}
                </HeaderChip>
              )}
              {template.who && (
                <HeaderChip icon={UsersIcon} label="To" showLabel>
                  {template.who}
                </HeaderChip>
              )}
              {edited && (
                <HeaderChip icon={PencilIcon} label="Last change">
                  {edited}
                </HeaderChip>
              )}
            </>
          }
          actions={
            <EmailSwitch
              template={template}
              disabled={!template.ready || busy}
              onChange={() => ask('switch')}
            />
          }
          onBack={() => void navigate(LIST_PATH)}
        />

        {/* The header above and the buttons below stay put; only this part scrolls. */}
        <div className="bg-surface border-border relative border-t p-3 sm:p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <div className="grid items-start gap-3 @[60rem]:grid-cols-2 lg:@[60rem]:h-full lg:@[60rem]:grid-rows-[minmax(0,1fr)] lg:@[60rem]:items-stretch">
            <div className="relative flex min-w-0 flex-col gap-3 *:shrink-0 lg:@[60rem]:min-h-0 lg:@[60rem]:overflow-y-auto">
              <Section title="Message" icon={<PencilIcon width={15} height={15} />}>
                {template.placeholders.length > 0 && (
                  <div className="bg-surface border-border flex flex-wrap items-center gap-1.5 rounded-lg border px-3 py-2">
                    <span className="text-text-muted text-[0.78rem]">Insert:</span>
                    {template.placeholders.map((placeholder) => (
                      <button
                        key={placeholder.token}
                        type="button"
                        title={placeholder.label || undefined}
                        disabled={busy}
                        onClick={() => insert(placeholder.token)}
                        className="border-border-strong bg-bg text-accent hover:bg-accent hover:text-accent-contrast cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[0.75rem]"
                      >
                        {placeholder.token}
                      </button>
                    ))}
                  </div>
                )}
                {field('subject', 'Subject')}
                {field('title', 'Title')}
                {field('text', 'Text', 6, 'one paragraph per line')}
                {field('note', 'Note', 2)}
              </Section>
              {template.canChooseRecipients && (
                <Section title="Send to" icon={<MailIcon width={15} height={15} />}>
                  {field('sendTo', 'Addresses', 3, 'one per line')}
                </Section>
              )}
              {template.fixedPart && (
                <Section
                  title="Always included"
                  icon={<LockIcon width={15} height={15} />}
                  aside="Cannot be edited"
                >
                  <p className="text-text-muted m-0 whitespace-pre-line">
                    {template.fixedPart}
                  </p>
                </Section>
              )}
            </div>

            <section
              aria-label="Preview"
              className={`${CARD} flex min-w-0 flex-col lg:@[60rem]:min-h-0`}
            >
              <div className="bg-accent-tint border-border flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
                <h2 className="m-0 flex items-center gap-2 text-[0.85rem] font-bold">
                  <EyeIcon width={15} height={15} />
                  Preview
                </h2>
                <div role="group" aria-label="Preview size" className={SEGMENTS}>
                  {[false, true].map((small) => (
                    <button
                      key={String(small)}
                      type="button"
                      aria-pressed={phone === small}
                      onClick={() => setPhone(small)}
                      className={segment(phone === small)}
                    >
                      {small ? 'Phone' : 'Desktop'}
                    </button>
                  ))}
                </div>
              </div>
              {outOfDate && (
                <div className="bg-warning-bg text-warning flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[0.78rem] font-bold">
                  <span>You have changed the text since this preview.</span>
                  <button
                    type="button"
                    onClick={showPreview}
                    className="cursor-pointer border-none bg-transparent p-0 font-bold text-inherit underline"
                  >
                    Update preview
                  </button>
                </div>
              )}
              <dl className="border-border m-0 grid grid-cols-[4rem_minmax(0,1fr)] gap-1 border-b px-4 py-3 text-[0.8rem]">
                <dt className="text-text-muted">To</dt>
                <dd className="m-0">{template.who || '—'}</dd>
                <dt className="text-text-muted">Subject</dt>
                <dd className="m-0 font-bold break-words">
                  {preview.data?.subject || '—'}
                </dd>
              </dl>
              <div className="bg-surface flex justify-center p-3 lg:@[60rem]:min-h-48 lg:@[60rem]:flex-1">
                {preview.isError ? (
                  <LoadError
                    error={toUserMessage(preview.error)}
                    onRetry={() => void preview.refetch()}
                  />
                ) : (
                  // Cleaned by the library, then drawn in an iframe with no scripts or forms.
                  <div
                    aria-busy={preview.isFetching}
                    className={`h-[28rem] w-full lg:@[60rem]:h-auto [&_iframe]:block [&_iframe]:h-full [&_iframe]:w-full [&_iframe]:border [&_iframe]:bg-white [&>div]:h-full ${
                      phone
                        ? '[&_iframe]:border-border-strong max-w-[22rem] [&_iframe]:rounded-2xl [&_iframe]:border-[6px]'
                        : '[&_iframe]:border-border'
                    } ${preview.isFetching ? 'opacity-60' : ''}`}
                  >
                    <Letter
                      useIframe
                      html={preview.data?.html ?? ''}
                      iframeTitle="Email preview"
                      // A logo built into the email (`data:`) would otherwise be stripped.
                      allowedSchemas={IMAGE_SCHEMAS}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        <div className="bg-bg border-border sticky bottom-0 z-10 grid shrink-0 grid-cols-2 items-center gap-2 border-t px-3 py-2 sm:flex sm:flex-wrap sm:px-4 lg:static">
          <span
            className={`col-span-2 mr-auto text-[0.8rem] font-bold ${
              changed.length ? 'text-warning' : 'text-text-muted'
            }`}
          >
            {changed.length
              ? `${changed.length} unsaved change${changed.length > 1 ? 's' : ''}`
              : 'No unsaved changes'}
          </span>
          <button
            type="button"
            disabled={!template.ready || busy}
            onClick={() => ask('reset')}
            className={`${BUTTON} text-danger`}
          >
            <RefreshIcon width={15} height={15} />
            Reset
          </button>
          <button type="button" onClick={showPreview} className={BUTTON}>
            <EyeIcon width={15} height={15} />
            Preview
          </button>
          <button type="button" disabled={busy} onClick={sendTest} className={BUTTON}>
            <MailIcon width={15} height={15} />
            Send test to me
          </button>
          <button
            type="button"
            disabled={!template.ready || busy || changed.length === 0}
            onClick={() => ask('save')}
            className={PRIMARY_BUTTON}
          >
            Save
          </button>
        </div>
      </article>

      {asking && (
        <ConfirmEmailDialog
          title={
            asking === 'save'
              ? `Update “${template.name}”?`
              : asking === 'reset'
                ? `Reset “${template.name}”?`
                : `Switch ${template.enabled ? 'off' : 'on'} “${template.name}”?`
          }
          confirmLabel={asking === 'reset' ? 'Yes, reset' : 'Yes, update'}
          busy={busy}
          error={write.isError ? toUserMessage(write.error) : null}
          onConfirm={confirm}
          onClose={() => setAsking(null)}
        >
          {asking === 'save'
            ? `Changed: ${changed.map((name) => FIELD_LABELS[name]).join(', ')}. The next emails will use this wording.`
            : asking === 'reset'
              ? 'Your wording will be replaced by the original text.'
              : template.enabled
                ? 'This email will no longer be sent.'
                : 'This email will be sent again.'}
        </ConfirmEmailDialog>
      )}
    </>
  )
}

function Section({
  title,
  icon,
  aside,
  children,
}: {
  title: string
  icon: ReactNode
  aside?: string
  children: ReactNode
}) {
  return (
    <section aria-label={title} className={CARD}>
      <div className="bg-accent-tint border-border flex items-center justify-between gap-2 border-b px-4 py-2">
        <h2 className="m-0 flex items-center gap-2 text-[0.85rem] font-bold">
          {icon}
          {title}
        </h2>
        {aside && <span className="text-text-muted text-[0.75rem]">{aside}</span>}
      </div>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </section>
  )
}
