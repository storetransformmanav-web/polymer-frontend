import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SpinnerIcon } from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { PriceKind, RecalcResponse } from '../../../lib/api/pricing.ts'
import { usePricingWrites } from '../hooks/usePricing.ts'

const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

interface Props {
  code: string
  kind: PriceKind
  onClose: () => void
  onApplied: (message: string) => void
}

/**
 * Recalculate the cost- and retail-based prices in two steps: **Preview changes** (`dry_run=true`, nothing
 * is saved — it only lists what would change, price now → price new) and then **Apply N changes**
 * (`dry_run=false`). Cancel is focused; a refusal shows inside the window and it stays open.
 */
export function RecalcDialog({ code, kind, onClose, onApplied }: Props) {
  const { recalculate } = usePricingWrites()
  const [preview, setPreview] = useState<RecalcResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = recalculate.isPending

  async function run(dryRun: boolean) {
    setError(null)
    try {
      const answer = await recalculate.mutateAsync({ code, kind, dryRun })
      if (dryRun) setPreview(answer)
      else onApplied(answer.message)
    } catch (caught) {
      setError(toUserMessage(caught))
    }
  }

  const count = preview?.count ?? 0
  return (
    <Dialog
      title={`Recalculate ${code}`}
      role="dialog"
      extraWide
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={busy}
            onClick={onClose}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(true)}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            {busy && !preview && (
              <SpinnerIcon width={16} height={16} className="animate-spin" />
            )}
            {preview ? 'Preview again' : 'Preview changes'}
          </button>
          {preview && count > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(false)}
              className={`${BUTTON} bg-accent border-transparent text-white hover:opacity-90`}
            >
              {busy && <SpinnerIcon width={16} height={16} className="animate-spin" />}
              Apply {count.toLocaleString('en-GB')} {count === 1 ? 'change' : 'changes'}
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3 text-left">
        <p className="text-text m-0 text-[0.88rem]">
          Works out again the prices that follow the cost or the retail price. Preview
          first: nothing is saved until you apply.
        </p>
        {preview && (
          <>
            <FormMessage tone="info">
              {preview.count === 0
                ? 'Nothing would change.'
                : `${preview.message || 'Preview'} — ${preview.count.toLocaleString('en-GB')} ${
                    preview.count === 1 ? 'price' : 'prices'
                  } would change.`}
            </FormMessage>
            {preview.changes.length > 0 && (
              <div className="border-border max-h-72 overflow-auto rounded-lg border">
                <table className="w-full border-collapse text-[0.82rem]">
                  <thead>
                    <tr className="bg-table-head text-left text-[0.68rem] tracking-wide uppercase">
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-center">From qty</th>
                      <th className="px-3 py-2">Rule</th>
                      <th className="px-3 py-2 text-right">Now</th>
                      <th className="px-3 py-2 text-right">New</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.changes.map((change) => (
                      <tr
                        key={`${change.sku}:${change.minQty}`}
                        className="border-border border-t"
                      >
                        <td className="px-3 py-2 font-semibold">{change.sku}</td>
                        <td className="px-3 py-2 text-center tabular-nums">
                          {change.minQty}
                        </td>
                        <td className="px-3 py-2">{change.rule || '—'}</td>
                        <td className="text-text-muted px-3 py-2 text-right tabular-nums">
                          {change.priceNow || '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {change.priceNew || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {preview.skipped.length > 0 && (
              <p className="text-text-muted m-0 text-[0.8rem]">
                Skipped: {preview.skipped.join(' · ')}
              </p>
            )}
          </>
        )}
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </div>
    </Dialog>
  )
}
