import { Badge } from '../../../components/ui/Badge.tsx'
import { PaperclipIcon } from '../../../components/ui/icons.tsx'
import { SidePanel } from '../../../components/ui/SidePanel.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { attachmentName, type EmailLogItem } from '../../../lib/api/emailLog.ts'
import { formatDateTimeZone } from '../../../lib/format.ts'
import { useEmailLogDetail } from '../hooks/useEmailLog.ts'
import { EmailFrame } from './EmailFrame.tsx'
import { LoadError } from './shared.tsx'
import { BUTTON } from './styles.ts'

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-text-muted text-[0.68rem] font-bold tracking-wide uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-[0.85rem] break-words">{children}</dd>
    </div>
  )
}

/**
 * A right-hand panel with one email of the log: who, when, whether it failed and why, its
 * attachments and the email as it was sent. The HTML is drawn by `EmailFrame` (cleaned, in a
 * sandboxed iframe), never as markup of this page. The row already loaded fills the panel while the
 * full record (`GET /email-log/{id}`) is read.
 */
export function EmailLogPreview({
  id,
  row,
  onClose,
}: {
  id: string | number
  row: EmailLogItem | null
  onClose: () => void
}) {
  const detail = useEmailLogDetail(id)
  const email = detail.data ?? row
  const failed = email?.status === 'failed'
  const attachments = (email?.attachments ?? []).map(attachmentName)
  const html = detail.data?.html ?? ''

  return (
    <SidePanel
      wide
      title={`Email #${id}`}
      label="Email preview"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={BUTTON}>
            Close
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        {email && (
          <>
            <div className="flex flex-col items-start gap-2">
              <h3 className="m-0 text-[1.05rem] leading-snug font-bold">
                {email.subject || '(no subject)'}
              </h3>
              <Badge tone={failed ? 'danger' : 'success'}>
                {failed ? 'Failed' : 'Sent'}
              </Badge>
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Fact label="Email">{email.kind_label || email.kind || '—'}</Fact>
              <Fact label="Sent at">
                {email.sent_at ? `${formatDateTimeZone(email.sent_at)}` : '—'}
              </Fact>
              <Fact label="From">{email.from_email || '—'}</Fact>
              <Fact label="To">
                <strong className="font-semibold">{email.to_name}</strong>
                <br />
                <span className="text-text-muted">{email.to_email}</span>
              </Fact>
              <Fact label="Sent by">
                {email.sent_by_label || email.sent_by?.full_name || 'Automatic'}
              </Fact>
              <Fact label="Attachments">
                {attachments.length === 0 ? (
                  'None'
                ) : (
                  <ul className="m-0 list-none p-0">
                    {attachments.map((name, i) => (
                      <li key={`${name}-${i}`} className="flex items-center gap-1.5">
                        <PaperclipIcon width={13} height={13} />
                        {name}
                      </li>
                    ))}
                  </ul>
                )}
              </Fact>
            </dl>
            {failed && email.error && (
              <div
                role="note"
                className="bg-danger-bg text-danger rounded-lg px-3 py-2.5 text-[0.85rem]"
              >
                <strong>Why it failed</strong>
                <br />
                {email.error}
              </div>
            )}
          </>
        )}

        <h3 className="m-0 text-[0.78rem] font-bold tracking-wide uppercase">Preview</h3>
        {detail.isPending ? (
          <div role="status" className="flex flex-col gap-2">
            <span className="sr-only">Loading email</span>
            <div className="bg-accent-tint/60 h-72 animate-pulse rounded-md" />
          </div>
        ) : detail.isError ? (
          <LoadError
            error={toUserMessage(detail.error)}
            onRetry={() => void detail.refetch()}
          />
        ) : html ? (
          <>
            <EmailFrame html={html} phone={false} busy={false} />
            <p className="text-text-muted m-0 text-[0.75rem]">
              The email as it was sent. Scripts and forms in it can't run.
            </p>
          </>
        ) : (
          <div className="border-border-strong bg-accent-tint/40 text-text-muted rounded-lg border border-dashed px-4 py-8 text-center text-[0.85rem]">
            <strong className="text-text mb-1 block">No stored copy of this email</strong>
            {detail.data?.html_note ||
              'This email was logged without a copy of its content.'}
          </div>
        )}
      </div>
    </SidePanel>
  )
}
