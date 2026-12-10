import { useState } from 'react'
import { ChoiceEdit } from '../../../components/ui/ChoiceEdit.tsx'
import { RevealedPin, type ViewedPin } from '../../profile/index.ts'
import { UserPinDialog } from './UserPinDialog.tsx'
import { DoubleClickEdit } from '../../../components/ui/DoubleClickEdit.tsx'
import { EyeIcon, EyeOffIcon, PencilIcon } from '../../../components/ui/icons.tsx'
import type { UserCreateEmployee, UserDetail } from '../../../lib/api/endpoints.ts'
import { formatDate } from '../../../lib/format.ts'
import { useManagerOptions } from '../hooks/useManagerOptions.ts'
import { readEmployee, type EmployeeField } from '../utils/profileDraft.ts'
import { buildUserEmployeeBody } from '../utils/userEdit.ts'
import {
  UK_INPUT_MODE,
  UK_LIMITS,
  UK_PLACEHOLDERS,
  filterUkInput,
  normalizeUkField,
  validateUkField,
} from '../../../lib/ukValidation.ts'
import type { AskUserUpdate } from './UserEditCells.tsx'

type Kind = 'text' | 'date' | 'time' | 'number'

const show = (value: string, kind: Kind) =>
  value === '' ? '—' : kind === 'date' ? formatDate(value) : value

/**
 * One of a user's employee details, changed where it is shown: the small pencil (or a double-click,
 * or Enter on it) turns it into a box — a date box opens its calendar on a click — and Enter or
 * leaving it asks "Are you sure?" with old → new; only "Yes, update" sends it, as the `employee`
 * block of `PUT /users/{user_id}` holding just this field. Escape sends nothing.
 */
export function UserEmployeeCell({
  user,
  field,
  label,
  kind = 'text',
  onAsk,
}: {
  user: UserDetail
  field: EmployeeField
  label: string
  kind?: Kind
  onAsk: AskUserUpdate
}) {
  const saved = readEmployee(user, field)
  // The saved dates, so a new one is checked against them (joining before leaving…).
  const related = {
    joining_date: readEmployee(user, 'joining_date'),
    leaving_date: readEmployee(user, 'leaving_date'),
    date_of_birth: readEmployee(user, 'date_of_birth'),
  }

  return (
    <DoubleClickEdit
      value={saved}
      showActions
      label={label}
      showIcon
      maxLength={UK_LIMITS[field]}
      placeholder={UK_PLACEHOLDERS[field]}
      filter={(value) => filterUkInput(field, value)}
      inputMode={UK_INPUT_MODE[field] === 'email' ? undefined : UK_INPUT_MODE[field]}
      inputType={kind === 'text' ? undefined : kind}
      validate={(value) => validateUkField(field, value, related)}
      onCommit={(raw) => {
        const next = normalizeUkField(field, raw)
        if (next === saved) return
        const employee: UserCreateEmployee =
          field === 'late_grace_minutes'
            ? { late_grace_minutes: Number(next) }
            : // A date or time cleared is `null`: the API refuses an empty text for them.
              { [field]: kind !== 'text' && next === '' ? null : next }
        onAsk({
          change: {
            label,
            from: show(saved, kind),
            to: show(next, kind),
          },
          body: buildUserEmployeeBody(user, employee),
        })
      }}
      display={
        <span className={`break-all ${saved === '' ? 'text-text-muted' : ''}`}>
          {show(saved, kind)}
        </span>
      }
    />
  )
}

/** The manager, chosen from the other users (a dropdown that opens on a double-click or its pencil). */
export function UserManagerCell({
  user,
  onAsk,
}: {
  user: UserDetail
  onAsk: AskUserUpdate
}) {
  const manager = user.employee?.manager
  const current = manager?.user_id ?? ''
  const { managers } = useManagerOptions(true)
  const name = (id: string) =>
    id === '' ? 'No manager' : (managers.find((person) => person.id === id)?.label ?? id)

  const display = (
    <span className={manager?.full_name ? '' : 'text-text-muted'}>
      {manager?.full_name
        ? `${manager.full_name}${manager.employee_code ? ` · ${manager.employee_code}` : ''}`
        : '—'}
    </span>
  )
  // The people list hasn't arrived (or failed): show the manager, nothing to choose from.
  if (managers.length === 0) return display

  return (
    <ChoiceEdit
      value={current}
      label="Manager"
      display={display}
      options={[
        { value: '', label: 'No manager' },
        ...managers
          .filter((person) => person.id !== user.id)
          .map((person) => ({ value: person.id, label: person.label })),
      ]}
      onCommit={(next) =>
        onAsk({
          change: {
            label: 'Manager',
            from: manager?.full_name ?? 'No manager',
            to: name(next),
          },
          // No manager is `null`: the API takes only a UUID or null here.
          body: buildUserEmployeeBody(user, { manager_user_id: next || null }),
        })
      }
    />
  )
}

const PIN_BUTTON =
  'text-text-muted hover:text-accent inline-flex shrink-0 cursor-pointer border-none bg-transparent p-0.5 opacity-70 transition-colors hover:opacity-100'

/**
 * The security PIN of another person. It is never shown (`******` when one is set). What may be done
 * is the backend's `employee.security_pin.access`: **null or missing hides the eye and Change PIN**;
 * `can_view` shows the eye and `can_change` the pencil, and each opens `UserPinDialog`, which asks
 * for a reason (and, for HR, the emailed code) before the backend answers the PIN or sets the new one.
 * A viewed PIN is shown for the backend's `show_seconds` and then hidden; it is never stored.
 */
export function UserPinCell({ user }: { user: UserDetail }) {
  const pin = user.employee?.security_pin
  const access = pin?.access
  const [dialog, setDialog] = useState<'view' | 'change' | null>(null)
  const [viewed, setViewed] = useState<ViewedPin | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const isSet = pin?.is_set
  const name = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email

  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      {viewed ? (
        <RevealedPin viewed={viewed} onExpire={() => setViewed(null)} />
      ) : isSet == null ? (
        <span className="text-text-muted font-normal">—</span>
      ) : isSet ? (
        <span className="tracking-widest">******</span>
      ) : (
        'Not set'
      )}
      {viewed && (
        <button
          type="button"
          aria-label="Hide security PIN"
          title="Hide PIN"
          onClick={() => setViewed(null)}
          className={PIN_BUTTON}
        >
          <EyeOffIcon width={13} height={13} />
        </button>
      )}
      {access?.can_view && !viewed && isSet !== false && (
        <button
          type="button"
          aria-label="View security PIN"
          title="View PIN"
          onClick={() => {
            setNotice(null)
            setDialog('view')
          }}
          className={PIN_BUTTON}
        >
          <EyeIcon width={13} height={13} />
        </button>
      )}
      {access?.can_change && (
        <button
          type="button"
          aria-label="Change security PIN"
          title="Change PIN"
          onClick={() => {
            setViewed(null)
            setNotice(null)
            setDialog('change')
          }}
          className={PIN_BUTTON}
        >
          <PencilIcon width={13} height={13} />
        </button>
      )}
      {notice && (
        <span role="status" className="text-accent text-[0.78rem] font-normal">
          {notice}
        </span>
      )}
      {dialog && access && (
        <UserPinDialog
          action={dialog}
          userId={user.id}
          userName={name}
          access={{
            codeRequired: access.code_required === true,
            reasonRequired: access.reason_required === true,
          }}
          onClose={() => setDialog(null)}
          onViewed={(result) => {
            setDialog(null)
            setViewed(result)
          }}
          onChanged={(message) => {
            setDialog(null)
            setNotice(message || 'PIN changed.')
          }}
        />
      )}
    </span>
  )
}
