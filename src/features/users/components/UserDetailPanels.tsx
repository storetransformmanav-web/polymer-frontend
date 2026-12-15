import type { ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import { CopyButton } from '../../../components/ui/CopyButton.tsx'
import type { Shop } from '../../../lib/api/endpoints.ts'
import {
  DETAIL_TD as TD,
  DETAIL_TH as TH,
  DetailSection,
  DetailSkeleton,
} from '../../../components/ui/DetailSection.tsx'
import {
  ListChecksIcon,
  PhoneIcon,
  LockIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import type { UserDetail } from '../../../lib/api/endpoints.ts'
import { formatDateTime } from '../../../lib/format.ts'
import { areaLabel } from '../utils/format.ts'
import { type EmployeeField, type ProfileField } from '../utils/profileDraft.ts'
import { buildUserEmployeeBody } from '../utils/userEdit.ts'
import { UserProfileInput, type ProfileEditor } from './UserProfileInput.tsx'
import { UserTextCell, type AskUserUpdate } from './UserEditCells.tsx'
import { UserEmployeeCell, UserManagerCell, UserPinCell } from './UserEmployeeCells.tsx'
import { UserStoreAccess } from './UserStoreAccess.tsx'
import type { UserUpdateRequest } from './UserUpdateDialog.tsx'

const dateTimeOrNull = (value: string | null | undefined) =>
  value ? formatDateTime(value) : null

/** One line of a card: a muted label and its value (or its small pencil) on the same row. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border hover:bg-accent-tint/30 -mx-1 flex items-start gap-3 rounded-sm border-t px-1 py-2 text-[0.88rem] transition-colors first:border-t-0 first:pt-1 last:pb-1">
      <dt className="text-text-muted w-36 shrink-0 pt-0.5 font-medium">{label}</dt>
      <dd className="m-0 min-w-0 flex-1 font-semibold break-words">{children}</dd>
    </div>
  )
}

// --- Overview -----------------------------------------------------------------

interface OverviewProps {
  user: UserDetail | null
  /** Asks "Are you sure?" for a change made with a small pencil. */
  onAsk: AskUserUpdate
  /** Set while the whole profile is being edited: every field is then a box. */
  editor?: ProfileEditor
}

/**
 * The account (with the date of birth), employment (with tax and National Insurance), address and emergency contact. To read, every
 * editable value has a small pencil of its own (one field, asked about and saved alone); with
 * `editor` every value is a box, saved together. The role, status, last login, "user since"
 * and employee code are in the header.
 */
export function UserOverviewPanel({ user, onAsk, editor }: OverviewProps) {
  if (!user) return <DetailSkeleton />
  const box = (field: ProfileField) =>
    editor && <UserProfileInput field={field} editor={editor} />
  const cell = (
    field: EmployeeField,
    label: string,
    kind?: 'text' | 'date' | 'time' | 'number',
  ) => {
    if (editor) return box(field)
    // Every editable value has its own pencil (one field, asked about and saved on its own).
    return (
      <UserEmployeeCell
        user={user}
        field={field}
        label={label}
        kind={kind}
        onAsk={onAsk}
      />
    )
  }
  // A card with a problem in it is opened.
  const broken = (...fields: ProfileField[]) =>
    fields.some((field) => editor?.errors[field])

  return (
    // Three columns from `lg` (two from `md`, one on a phone): Profile & Account (with the date
    // of birth), Employment (with the tax and National Insurance details) and, stacked, Address
    // and Emergency contact. Cards are as tall as their content, the first two end level.
    <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex min-w-0 flex-col [&>section]:grow [&>section[data-state=closed]]:grow-0">
        <DetailSection
          title="Profile & Account"
          icon={UsersIcon}
          compact
          tinted
          forceOpen={broken(
            'firstName',
            'lastName',
            'email',
            'phone',
            'date_of_birth',
            'address_line1',
            'address_line2',
            'city',
            'postcode',
          )}
        >
          <dl className="m-0">
            <Row label="First name">
              {box('firstName') ?? (
                <UserTextCell user={user} field="firstName" onAsk={onAsk} />
              )}
            </Row>
            <Row label="Last name">
              {box('lastName') ?? (
                <UserTextCell user={user} field="lastName" onAsk={onAsk} />
              )}
            </Row>
            <Row label="Email">
              {box('email') ?? (
                <UserTextCell
                  user={user}
                  field="email"
                  onAsk={onAsk}
                  after={<CopyButton value={user.email} label="Copy email" />}
                />
              )}
            </Row>
            <Row label="Phone">
              {box('phone') ?? <UserTextCell user={user} field="phone" onAsk={onAsk} />}
            </Row>
            <Row label="Date of birth">
              {cell('date_of_birth', 'Date of birth', 'date')}
            </Row>
            <Row label="Sign-in">
              {user.google_linked ? (
                <Badge tone="default">Google</Badge>
              ) : (
                <Badge tone="neutral">Email code</Badge>
              )}
            </Row>
          </dl>
          <dl className="border-border m-0 mt-3 border-t pt-3">
            <Row label="Address line 1">{cell('address_line1', 'Address line 1')}</Row>
            <Row label="Address line 2">{cell('address_line2', 'Address line 2')}</Row>
            <Row label="City">{cell('city', 'City')}</Row>
            <Row label="Postcode">{cell('postcode', 'Postcode')}</Row>
          </dl>
        </DetailSection>
      </div>

      <div className="flex min-w-0 flex-col gap-3 [&>section:last-child]:grow [&>section[data-state=closed]]:grow-0">
        <DetailSection
          title="Employment"
          icon={UsersIcon}
          compact
          tinted
          forceOpen={broken(
            'position',
            'department',
            'joining_date',
            'leaving_date',
            'shift_start',
            'late_grace_minutes',
            'tax_code',
            'ni_number',
            'ni_category',
          )}
        >
          <dl className="m-0 grid md:grid-cols-2">
            <div className="min-w-0 md:pr-4">
              <Row label="Employment status">
                {user.employee?.employment_status ?? '—'}
              </Row>
              <Row label="Position">{cell('position', 'Position')}</Row>
              <Row label="Department">{cell('department', 'Department')}</Row>
              <Row label="Manager">
                {box('manager_user_id') ?? <UserManagerCell user={user} onAsk={onAsk} />}
              </Row>
              <Row label="Joining date">
                {cell('joining_date', 'Joining date', 'date')}
              </Row>
              <Row label="Leaving date">
                {cell('leaving_date', 'Leaving date', 'date')}
              </Row>
            </div>
            <div className="border-border min-w-0 md:border-l md:pl-4">
              <Row label="Shift starts">
                {cell('shift_start', 'Shift starts', 'time')}
              </Row>
              <Row label="Late grace (min)">
                {cell('late_grace_minutes', 'Late grace (minutes)', 'number')}
              </Row>
              <Row label="Tax code">{cell('tax_code', 'Tax code')}</Row>
              <Row label="NI number">{cell('ni_number', 'NI number')}</Row>
              <Row label="NI category">{cell('ni_category', 'NI category')}</Row>
            </div>
          </dl>
        </DetailSection>

        <DetailSection
          title="Emergency Contact"
          icon={PhoneIcon}
          compact
          tinted
          forceOpen={broken('emergency_name', 'emergency_phone')}
        >
          <dl className="m-0 grid md:grid-cols-2">
            <div className="min-w-0 md:pr-4">
              <Row label="Contact name">{cell('emergency_name', 'Contact name')}</Row>
            </div>
            <div className="border-border min-w-0 md:border-l md:pl-4">
              <Row label="Contact phone">{cell('emergency_phone', 'Contact phone')}</Row>
            </div>
          </dl>
        </DetailSection>
      </div>
    </div>
  )
}

// --- Security & Access --------------------------------------------------------

interface SecurityAccessProps {
  user: UserDetail | null
  /** Every store the signed-in user can see — what this user can be given. */
  shops: Shop[]
  /** Store key → display name. */
  shopNames: Record<string, string>
  /** Asks "Are you sure?" for a change; `onSaved` runs once it went through. */
  onAsk: (request: UserUpdateRequest, onSaved?: () => void) => void
}

const yesNoBadge = (value: boolean | undefined) =>
  value === undefined ? (
    <span className="text-text-muted">—</span>
  ) : (
    <Badge tone={value ? 'success' : 'neutral'}>{value ? 'Yes' : 'No'}</Badge>
  )

/**
 * The security PIN (full width, laid out like My profile's, the pencil beside the dots changes it), then store access
 * and reminder emails side by side, then the permissions. Role and status are in the header, so
 * they are not repeated here.
 */
export function UserSecurityAccessPanel({
  user,
  shops,
  shopNames,
  onAsk,
}: SecurityAccessProps) {
  if (!user) return <DetailSkeleton />

  const pin = user.employee?.security_pin
  // Only a PIN the backend reports as locked (failed attempts, or a "locked until" time) can be unlocked.
  const isLocked = Boolean(pin?.locked_until) || (pin?.failed_attempts ?? 0) > 0
  const areas = Object.entries(user.permissions ?? {}).sort(([a], [b]) =>
    a.localeCompare(b),
  )

  return (
    <div className="flex flex-col gap-3">
      <DetailSection title="Security & Access" icon={ShieldCheckIcon} compact tinted>
        <div className="grid md:grid-cols-2">
          <div className="min-w-0 md:pr-4">
            <h4 className="m-0 mb-1 flex items-center gap-2 text-[0.9rem] font-semibold">
              <ShieldCheckIcon width={16} height={16} className="text-accent" />
              Security PIN
            </h4>
            <dl className="m-0">
              <Row label="PIN">
                <UserPinCell user={user} />
              </Row>
              <Row label="Last set">{dateTimeOrNull(pin?.set_at) ?? '—'}</Row>
              <Row label="Set by">{pin?.set_by ?? '—'}</Row>
            </dl>
          </div>
          <div className="border-border min-w-0 border-t pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4">
            <h4 className="m-0 mb-1 flex items-center gap-2 text-[0.9rem] font-semibold">
              <LockIcon width={16} height={16} className="text-accent" />
              Access & Login
            </h4>
            <dl className="m-0">
              <Row label="Failed attempts">
                {pin?.failed_attempts == null ? '—' : String(pin.failed_attempts)}
              </Row>
              <Row label="Locked until">
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  <span>{dateTimeOrNull(pin?.locked_until) ?? '—'}</span>
                  {pin?.is_set && isLocked && (
                    <button
                      type="button"
                      onClick={() =>
                        onAsk({
                          change: {
                            label: 'Security PIN lock',
                            from: dateTimeOrNull(pin.locked_until)
                              ? 'Locked'
                              : 'Not locked',
                            to: 'Unlocked',
                          },
                          body: buildUserEmployeeBody(user, {
                            unlock_security_pin: true,
                          }),
                        })
                      }
                      className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-md border px-2 py-0.5 text-[0.75rem] font-semibold transition-colors"
                    >
                      Unlock PIN
                    </button>
                  )}
                </span>
              </Row>
            </dl>
          </div>
        </div>
      </DetailSection>

      <div className="grid items-stretch gap-3 md:grid-cols-2 [&>section]:h-full [&>section[data-state=closed]]:h-auto [&>section[data-state=closed]]:self-start">
        <UserStoreAccess user={user} shops={shops} shopNames={shopNames} onAsk={onAsk} />

        <DetailSection
          title="Permissions"
          count={areas.length > 0 ? areas.length : undefined}
          icon={ListChecksIcon}
          compact
          tinted
        >
          {areas.length === 0 ? (
            <p className="text-text-muted m-0 flex items-center justify-center gap-2 py-2 text-[0.85rem]">
              <ListChecksIcon width={18} height={18} />
              No permissions listed for this user.
            </p>
          ) : (
            /* A plain table: the card around it already has the border. */
            <div className="border-border-strong max-h-80 overflow-auto rounded-lg border">
              <table className="w-full min-w-[320px] border-collapse">
                <thead className="sticky top-0 z-[1]">
                  <tr>
                    <th className={TH}>Area</th>
                    <th className={TH}>Can view</th>
                    <th className={TH}>Can manage</th>
                  </tr>
                </thead>
                <tbody>
                  {areas.map(([area, access]) => (
                    <tr
                      key={area}
                      className="border-border even:bg-surface border-b last:border-b-0"
                    >
                      <td className={`${TD} font-semibold`}>{areaLabel(area)}</td>
                      <td className={TD}>{yesNoBadge(access.view)}</td>
                      <td className={TD}>{yesNoBadge(access.manage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DetailSection>
      </div>
    </div>
  )
}
