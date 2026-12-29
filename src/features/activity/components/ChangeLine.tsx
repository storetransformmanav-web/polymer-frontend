import { parseChangeLine } from '../utils/changeLine.ts'

const OLD =
  'bg-danger-bg text-danger max-w-full truncate rounded px-1.5 py-0.5 font-semibold line-through decoration-1'
const NEW =
  'bg-accent-tint text-accent max-w-full truncate rounded px-1.5 py-0.5 font-semibold'

/**
 * One "what changed" sentence for people: what changed in small grey text, then the old value
 * (red, struck through) → the new value (green). A sentence that doesn't fit that shape is
 * shown as the backend wrote it. `roomy` is the entry page's size; the table uses the small one.
 */
export function ChangeLine({ line, roomy = false }: { line: string; roomy?: boolean }) {
  const parsed = parseChangeLine(line)
  const size = roomy ? 'text-[0.88rem]' : 'text-[0.78rem]'
  const labelSize = roomy ? 'text-[0.78rem]' : 'text-[0.7rem]'

  if (parsed.kind === 'text') {
    return (
      <span className={`${size} break-words`} title={line}>
        {parsed.text}
      </span>
    )
  }

  return (
    <span className="flex min-w-0 flex-col gap-0.5" title={line}>
      <span
        className={`text-text-muted ${labelSize} font-semibold ${roomy ? '' : 'line-clamp-2'}`}
      >
        {parsed.label}
      </span>
      {parsed.kind === 'move' ? (
        <span className={`flex min-w-0 items-center gap-1.5 ${size}`}>
          <span className={OLD}>{parsed.from || '—'}</span>
          <span aria-hidden="true" className="text-text-muted shrink-0">
            →
          </span>
          <span className="sr-only">changed to</span>
          <span className={NEW}>{parsed.to || '—'}</span>
        </span>
      ) : (
        <span className={`${size} break-words`}>{parsed.note}</span>
      )}
    </span>
  )
}
