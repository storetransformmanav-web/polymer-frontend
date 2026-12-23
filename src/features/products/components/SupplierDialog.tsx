import { useState, type ChangeEvent, type ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  InfoIcon,
  PencilIcon,
  SpinnerIcon,
  UserPlusIcon,
} from '../../../components/ui/icons.tsx'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { SUPPLIER_CODE_MAX, type Supplier } from '../../../lib/api/suppliers.ts'
import { useSaveSupplier } from '../hooks/useSuppliers.ts'
import {
  EMPTY_SUPPLIER_DRAFT,
  LEAD_TIME_MAX,
  NAME_MAX,
  PHONE_MAX,
  draftOf,
  supplierChanges,
  supplierErrors,
  type SupplierDraft,
} from '../utils/supplierDraft.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const INPUT =
  'bg-bg text-text focus-visible:outline-accent h-10 w-full min-w-0 rounded-lg border px-2.5 text-[0.88rem] font-normal focus-visible:outline-2 disabled:opacity-60'
const FORM_ID = 'supplier-form'

function Box({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="text-text flex min-w-0 flex-col gap-1 text-[0.78rem] font-semibold">
      {label}
      {children}
      {hint && !error && (
        <span className="text-text-muted text-[0.72rem] font-normal">{hint}</span>
      )}
      {error && (
        <span role="alert" className="text-danger text-[0.74rem] font-medium">
          {error}
        </span>
      )}
    </label>
  )
}

/**
 * **Add or change a supplier** (`PUT /suppliers/{code}`). The supplier's details are filled in once and
 * shown on every product of that supplier, so the change is confirmed first, with each old → new value.
 * `supplier` null adds a new one (its code is typed); an existing one keeps its Sage code. A box left
 * empty changes nothing: the API has no way to clear a value. A refusal shows the backend's message and
 * keeps what was typed. Never retried.
 */
export function SupplierDialog({
  supplier,
  shop,
  onClose,
  onSaved,
}: {
  supplier: Supplier | null
  shop: string | undefined
  onClose: () => void
  /** The backend saved it: its message. */
  onSaved: (message: string) => void
}) {
  const isNew = supplier === null
  const [draft, setDraft] = useState<SupplierDraft>(
    supplier ? draftOf(supplier) : EMPTY_SUPPLIER_DRAFT,
  )
  const [checked, setChecked] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const write = useSaveSupplier(shop)

  const errors = checked ? supplierErrors(draft, isNew) : {}
  const { body, changes } = supplierChanges(supplier, draft)
  const code = isNew ? draft.code.trim() : (supplier?.code ?? '')
  const set = (key: keyof SupplierDraft) => (event: ChangeEvent<HTMLInputElement>) => {
    write.reset()
    setDraft((current) => ({ ...current, [key]: event.target.value }))
  }

  function review() {
    setChecked(true)
    if (Object.keys(supplierErrors(draft, isNew)).length > 0) return
    if (changes.length === 0) return
    setConfirming(true)
  }

  async function confirm() {
    try {
      const answer = await write.save({ code, body })
      onSaved(answer.message || 'Supplier saved.')
    } catch {
      // The question stays open and shows the backend's message.
    }
  }

  const icon = (
    <span
      aria-hidden="true"
      className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
    >
      {confirming ? (
        <InfoIcon width={17} height={17} />
      ) : isNew ? (
        <UserPlusIcon width={17} height={17} />
      ) : (
        <PencilIcon width={16} height={16} />
      )}
    </span>
  )

  if (confirming) {
    return (
      <Dialog
        title={`Update supplier ${code}?`}
        banded
        heading="Update supplier"
        subtitle={code}
        onClose={() => setConfirming(false)}
        closeDisabled={write.isSaving}
        icon={icon}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              disabled={write.isSaving}
              onClick={() => setConfirming(false)}
              className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={write.isSaving}
              onClick={() => void confirm()}
              className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              {write.isSaving && (
                <SpinnerIcon width={15} height={15} className="animate-spin" />
              )}
              {write.isSaving ? 'Updating…' : 'Yes, update'}
            </button>
          </>
        }
      >
        <p className="text-text m-0 text-[0.9rem] font-semibold">
          Are you sure you want to update this?
        </p>
        <p className="text-text-muted m-0 text-[0.82rem]">
          The supplier is shown on every product that uses it
          {supplier?.products ? ` (${supplier.products} products)` : ''}.
        </p>
        <dl className="border-accent bg-accent-tint/50 m-0 flex flex-col gap-1 border-l-4 px-3 py-2.5 text-[0.82rem]">
          {changes.map((change) => (
            <div key={change.label} className="flex flex-wrap gap-x-2">
              <dt className="text-text font-bold">{change.label}</dt>
              <dd className="m-0 break-words">
                <span className="text-text-muted line-through">{change.from}</span>
                {' → '}
                <span className="text-text font-semibold">{change.to}</span>
              </dd>
            </div>
          ))}
        </dl>
        {write.error && <FormMessage tone="error">{write.error}</FormMessage>}
      </Dialog>
    )
  }

  return (
    <Dialog
      title={isNew ? 'Add a new supplier' : `Edit supplier ${code}`}
      role="dialog"
      banded
      heading={isNew ? 'Add a new supplier' : 'Edit supplier'}
      subtitle={isNew ? undefined : code}
      onClose={onClose}
      icon={icon}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="submit"
            form={FORM_ID}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            Save supplier
          </button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          review()
        }}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {isNew && (
          <div className="sm:col-span-2">
            <Box
              label="Supplier code"
              error={errors.code}
              hint="The Sage account code, or a new one. It can't be changed later."
            >
              <input
                data-autofocus
                type="text"
                maxLength={SUPPLIER_CODE_MAX}
                value={draft.code}
                onChange={set('code')}
                aria-invalid={errors.code ? true : undefined}
                className={`${INPUT} ${errors.code ? 'border-danger' : 'border-border-strong'}`}
              />
            </Box>
          </div>
        )}
        <div className="sm:col-span-2">
          <Box label="Supplier name" error={errors.name}>
            <input
              data-autofocus={isNew ? undefined : true}
              type="text"
              maxLength={NAME_MAX}
              value={draft.name}
              onChange={set('name')}
              aria-invalid={errors.name ? true : undefined}
              className={`${INPUT} ${errors.name ? 'border-danger' : 'border-border-strong'}`}
            />
          </Box>
        </div>
        <Box label="Contact name" error={errors.contactName}>
          <input
            type="text"
            maxLength={NAME_MAX}
            value={draft.contactName}
            onChange={set('contactName')}
            className={`${INPUT} ${errors.contactName ? 'border-danger' : 'border-border-strong'}`}
          />
        </Box>
        <Box label="Lead time (days)" error={errors.leadTime}>
          <input
            type="text"
            inputMode="numeric"
            maxLength={String(LEAD_TIME_MAX).length}
            value={draft.leadTime}
            onChange={set('leadTime')}
            aria-invalid={errors.leadTime ? true : undefined}
            className={`${INPUT} ${errors.leadTime ? 'border-danger' : 'border-border-strong'}`}
          />
        </Box>
        <Box label="Email" error={errors.email}>
          <input
            type="email"
            maxLength={MAX_TEXT}
            value={draft.email}
            onChange={set('email')}
            aria-invalid={errors.email ? true : undefined}
            className={`${INPUT} ${errors.email ? 'border-danger' : 'border-border-strong'}`}
          />
        </Box>
        <Box label="Phone" error={errors.phone}>
          <input
            type="tel"
            maxLength={PHONE_MAX}
            value={draft.phone}
            onChange={set('phone')}
            className={`${INPUT} ${errors.phone ? 'border-danger' : 'border-border-strong'}`}
          />
        </Box>
        <p className="text-text-muted m-0 text-[0.76rem] sm:col-span-2">
          A box left empty changes nothing.
        </p>
        {checked && changes.length === 0 && Object.keys(errors).length === 0 && (
          <FormMessage tone="error">Nothing has changed yet.</FormMessage>
        )}
      </form>
    </Dialog>
  )
}
