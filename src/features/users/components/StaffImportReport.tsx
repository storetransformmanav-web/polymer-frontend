import { Badge, type BadgeTone } from '../../../components/ui/Badge.tsx'
import { AlertTriangleIcon } from '../../../components/ui/icons.tsx'
import { formatNumber } from '../../../components/ui/csvImport/importFormat.ts'
import type { StaffImportReport, StaffImportRow } from '../../../lib/api/staffImport.ts'
import { fieldLabel } from '../../../lib/fieldLabel.ts'

type Kind = 'problem' | 'skipped' | 'new' | 'updated' | 'same' | 'other'

/** People who need attention first, those with no change last. */
const ORDER: Kind[] = ['problem', 'skipped', 'new', 'updated', 'other', 'same']

const KINDS: Record<Kind, { check: string; done: string; tone: BadgeTone }> = {
  problem: { check: 'Has a problem', done: 'Not imported', tone: 'danger' },
  skipped: { check: 'Will be skipped', done: 'Skipped', tone: 'warning' },
  new: { check: 'Will be added', done: 'Added', tone: 'success' },
  updated: { check: 'Will be updated', done: 'Updated', tone: 'info' },
  other: { check: 'Unknown', done: 'Unknown', tone: 'neutral' },
  same: { check: 'No change', done: 'No change', tone: 'neutral' },
}

function kindOf(action: string): Kind {
  const word = action.toLowerCase()
  if (word.startsWith('creat')) return 'new'
  if (word.startsWith('updat')) return 'updated'
  if (word.startsWith('unchang')) return 'same'
  if (word.startsWith('skip')) return 'skipped'
  if (word.startsWith('error')) return 'problem'
  return 'other'
}

const people = (count: number) =>
  `${formatNumber(count)} ${count === 1 ? 'person' : 'people'}`

/**
 * What the check (or the import) means, in plain words: the totals, then each person with what
 * happens to them and which details are set. Every figure, name, field and reason is the
 * backend's; it sends no old values, so none are shown.
 */
export function StaffImportReportView({
  report,
  done,
  message,
}: {
  report: StaffImportReport
  /** True after the import, false after the check. */
  done: boolean
  message: string
}) {
  const notImported = report.skipped + report.errors
  const changes = report.created + report.updated
  const nothing = changes === 0 && notImported === 0
  const headline = done
    ? nothing
      ? 'Import finished. Nothing was changed.'
      : `Import finished. ${people(changes)} added or updated.`
    : nothing
      ? 'Nothing will change if you import this file.'
      : `If you import, ${people(changes)} will be added or updated.`
  const cards = [
    { label: done ? 'Added' : 'To be added', value: report.created },
    { label: done ? 'Updated' : 'To be updated', value: report.updated },
    { label: 'No change', value: report.unchanged },
    { label: done ? 'Not imported' : 'Will not import', value: notImported },
  ]
  const emails = report.welcome_emails
  const rows = [...report.rows].sort(
    (a, b) => ORDER.indexOf(kindOf(a.action)) - ORDER.indexOf(kindOf(b.action)),
  )
  // The headline already says a check saves nothing.
  const note = /nothing has been saved/i.test(report.note) ? '' : report.note

  return (
    <div className="flex flex-col gap-3">
      <div
        role="status"
        className={`rounded-lg border px-4 py-3 ${done ? 'border-accent bg-accent-tint' : 'border-border-strong bg-surface'}`}
      >
        <p className="text-text m-0 text-[0.95rem] font-bold">{headline}</p>
        <p className="text-text-muted m-0 mt-0.5 text-[0.8rem]">
          {done ? message : 'This was only a check. Nothing has been saved yet.'}
          {` Your file has ${formatNumber(report.file_rows)} ${report.file_rows === 1 ? 'row' : 'rows'}. `}
          {emails === 0
            ? done
              ? 'No welcome emails were sent.'
              : 'No welcome emails will be sent.'
            : `${formatNumber(emails)} welcome ${emails === 1 ? 'email' : 'emails'} ${done ? 'sent.' : 'will be sent.'}`}
        </p>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cards.map(({ label, value }) => (
          <div
            key={label}
            className="border-border bg-surface flex flex-col rounded-lg border px-3 py-2"
          >
            <dt className="text-text-muted text-[0.72rem]">{label}</dt>
            <dd className="text-text m-0 text-[1.15rem] font-bold">
              {formatNumber(value)}
            </dd>
          </div>
        ))}
      </dl>

      {note && <p className="m-0 text-[0.82rem]">{note}</p>}

      {rows.length > 0 && (
        <section aria-label="People in the file">
          <h3 className="text-text m-0 mb-1.5 text-[0.9rem] font-bold">
            {done ? 'What happened to each person' : 'What will happen to each person'}
          </h3>
          <ul className="border-border m-0 max-h-[20rem] list-none overflow-y-auto rounded-lg border p-0">
            {rows.map((row, index) => (
              <Person key={`${row.row}-${index}`} row={row} done={done} />
            ))}
          </ul>
        </section>
      )}

      {report.skipped_people.length > 0 && (
        <NoteList title="Left out" items={report.skipped_people} />
      )}
      {report.unused_columns.length > 0 && (
        <UnusedColumns columns={report.unused_columns} />
      )}
    </div>
  )
}

function Person({ row, done }: { row: StaffImportRow; done: boolean }) {
  const kind = kindOf(row.action)
  const { tone } = KINDS[kind]
  const about = [row.email, row.position || row.role, row.employee_code].filter(Boolean)
  return (
    <li className="border-border flex flex-col gap-1.5 border-b px-3 py-2.5 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-text m-0 text-[0.88rem] font-bold">
            {row.name || `Row ${row.row}`}
          </p>
          <p className="text-text-muted m-0 text-[0.76rem] break-all">
            {about.join(' · ')}
          </p>
        </div>
        <Badge tone={tone} className="shrink-0">
          {done ? KINDS[kind].done : KINDS[kind].check}
        </Badge>
      </div>
      {row.fields.length > 0 && kind !== 'same' && (
        <p className="m-0 flex flex-wrap items-center gap-1 text-[0.76rem]">
          <span className="text-text-muted">
            {done ? 'Details saved:' : 'Details that will be saved:'}
          </span>
          {row.fields.map((field) => (
            <span
              key={field}
              className="bg-accent-tint text-text rounded-full px-2 py-0.5"
            >
              {fieldLabel(field)}
            </span>
          ))}
        </p>
      )}
      {row.reason && <p className="text-text-muted m-0 text-[0.76rem]">{row.reason}</p>}
      {row.warnings.map((warning, i) => (
        <p
          key={i}
          className="bg-warning-bg text-warning m-0 flex items-start gap-1.5 rounded-md px-2 py-1 text-[0.76rem] font-medium"
        >
          <AlertTriangleIcon width={13} height={13} className="mt-0.5 shrink-0" />
          {warning}
        </p>
      ))}
    </li>
  )
}

/** "MonStart (working days come from the role)" lines, gathered under their shared reason. */
function UnusedColumns({ columns }: { columns: string[] }) {
  const byReason = new Map<string, string[]>()
  for (const column of columns) {
    const match = /^(.*?)\s*\((.*)\)$/.exec(column)
    const [name, reason] = match ? [match[1], match[2]] : [column, '']
    byReason.set(reason, [...(byReason.get(reason) ?? []), name])
  }
  return (
    <details className="border-border rounded-lg border px-3 py-2">
      <summary className="text-text cursor-pointer text-[0.82rem] font-semibold">
        {columns.length === 1
          ? '1 column in your file is not used'
          : `${columns.length} columns in your file are not used`}
      </summary>
      {[...byReason].map(([reason, names]) => (
        <div key={reason} className="mt-2 text-[0.8rem]">
          {reason && (
            <p className="text-text m-0">
              {reason.charAt(0).toUpperCase() + reason.slice(1)}:
            </p>
          )}
          <p className="text-text-muted m-0">{names.join(', ')}</p>
        </div>
      ))}
    </details>
  )
}

function NoteList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="border-border rounded-lg border px-3 py-2">
      <p className="text-text m-0 text-[0.8rem] font-semibold">{title}</p>
      <ul className="text-text-muted m-0 list-disc pl-5 text-[0.8rem]">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
