import { useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  CalendarCheckIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../../components/ui/icons.tsx'
import { InfoTip } from '../../../components/ui/InfoTip.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_DANGER,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { LeaveTypeSetting } from '../../../lib/api/leave.ts'
import { useDeleteLeaveType, useLeaveTypes } from '../hooks/useLeaveTypes.ts'
import { AddLeaveTypeDialog } from './AddLeaveTypeDialog.tsx'
import { DeleteLeaveTypeDialog } from './DeleteLeaveTypeDialog.tsx'
import { EditLeaveTypeDialog } from './EditLeaveTypeDialog.tsx'
import { ADD_BUTTON, CARD, CARD_TITLE, HeadingTile, MUTED } from './SettingsCard.tsx'

const TH = 'bg-table-head sticky top-0 z-[1] px-4 py-[9px] text-left'
const TD = 'px-4 py-[9px]'

/** The leave types and their yearly allowances, with a button to add one. */
export function LeaveTypesCard({ fromSettings }: { fromSettings?: LeaveTypeSetting[] }) {
  const leaveTypes = useLeaveTypes(fromSettings)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState<string | null>(null)
  const [editing, setEditing] = useState<LeaveTypeSetting | null>(null)
  const [deleting, setDeleting] = useState<LeaveTypeSetting | null>(null)
  const remove = useDeleteLeaveType()
  const { types } = leaveTypes

  return (
    <section aria-label="Leave types" className={`${CARD} overflow-clip`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          <HeadingTile>
            <CalendarCheckIcon width={20} height={20} />
          </HeadingTile>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className={CARD_TITLE}>Leave Types</h2>
              <InfoTip
                label="Leave Types"
                text="Manage leave categories, yearly allowance and pay rules."
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setAdded(null)
            setAdding(true)
          }}
          className={`${ADD_BUTTON} ml-auto`}
        >
          <PlusIcon width={14} height={14} />
          Add Leave Type
        </button>
      </div>

      {added && (
        <div className="px-4 pb-3">
          <FormMessage tone="success">{added}</FormMessage>
        </div>
      )}
      {leaveTypes.error && (
        <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
          <FormMessage tone="error">{leaveTypes.error}</FormMessage>
          <button
            type="button"
            onClick={leaveTypes.retry}
            className="text-hr-accent cursor-pointer border-none bg-transparent p-0 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {types.length === 0 ? (
        !leaveTypes.error && (
          <p className={`${MUTED} border-border m-0 border-t px-4 py-10 text-center`}>
            {leaveTypes.isPending ? 'Loading leave types…' : 'No leave types yet.'}
          </p>
        )
      ) : (
        <div className="relative max-h-[19rem] [scrollbar-width:thin] [scrollbar-color:var(--color-border-strong)_transparent] overflow-auto [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full">
          <table className="w-full border-collapse">
            <thead className="text-text text-[11px] font-bold uppercase">
              <tr>
                <th scope="col" className={TH}>
                  Code
                </th>
                <th scope="col" className={TH}>
                  Name
                </th>
                <th scope="col" className={TH}>
                  Days per year
                </th>
                <th scope="col" className={TH}>
                  Pay
                </th>
                <th scope="col" className={`${TH} text-center`}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {types.map((type) => (
                <tr key={type.code} className="border-border border-t">
                  <td className={`${TD} font-semibold`}>
                    <span className="inline-flex items-center gap-2">
                      {type.color && (
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: type.color }}
                        />
                      )}
                      {type.code}
                    </span>
                  </td>
                  <td className={TD}>
                    <span className="inline-flex items-center gap-1.5">
                      {type.name}
                      {type.allowanceRule ? (
                        <InfoTip
                          label={`${type.name} allowance rules`}
                          text={type.allowanceRule}
                        />
                      ) : null}
                    </span>
                  </td>
                  <td className={`${TD} tabular-nums`}>
                    {type.daysPerYear === null ? 'No limit' : type.daysPerYear}
                  </td>
                  <td className={TD}>
                    {type.paid === null ? '—' : type.paid ? 'Paid' : 'Unpaid'}
                  </td>
                  <td className={`${TD} text-center`}>
                    <span className={ROW_ACTIONS}>
                      <button
                        type="button"
                        aria-label={`Edit leave type ${type.code}`}
                        title="Edit"
                        onClick={() => {
                          setAdded(null)
                          setEditing(type)
                        }}
                        className={ROW_ACTION}
                      >
                        <PencilIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete leave type ${type.code}`}
                        title="Delete"
                        onClick={() => {
                          remove.reset()
                          setAdded(null)
                          setDeleting(type)
                        }}
                        className={ROW_ACTION_DANGER}
                      >
                        <TrashIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {deleting && (
        <DeleteLeaveTypeDialog
          type={deleting}
          deleting={remove.isPending}
          error={remove.isError ? toUserMessage(remove.error) : null}
          onCancel={() => setDeleting(null)}
          onConfirm={() =>
            remove.mutate(deleting.code, {
              onSuccess: (answer) => {
                setDeleting(null)
                setAdded(answer.message || 'Leave type deleted.')
              },
            })
          }
        />
      )}

      {editing && (
        <EditLeaveTypeDialog
          type={editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null)
            setAdded(message || 'Leave type saved.')
          }}
        />
      )}

      {adding && (
        <AddLeaveTypeDialog
          onClose={() => setAdding(false)}
          onAdded={(message) => {
            setAdding(false)
            setAdded(message || 'Leave type added.')
          }}
        />
      )}
    </section>
  )
}
