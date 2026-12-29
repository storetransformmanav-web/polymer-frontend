/**
 * A backend "what changed" sentence, split into parts so it can be drawn as label / old → new.
 *   "Variant 123 – Stock at Unit 9: 0 → 10"  → { label, from: "0", to: "10" }
 *   "Collections: Bottles (removed)"          → { label: "Collections", note: "Bottles (removed)" }
 *   anything else                              → { text }
 * The words are the backend's; nothing is rewritten.
 */
export type ParsedChange =
  | { kind: 'move'; label: string; from: string; to: string }
  | { kind: 'note'; label: string; note: string }
  | { kind: 'text'; text: string }

const ARROW = ' → '

export function parseChangeLine(line: string): ParsedChange {
  const text = line.trim()
  const arrow = text.indexOf(ARROW)
  if (arrow > 0) {
    const head = text.slice(0, arrow)
    const to = text.slice(arrow + ARROW.length).trim()
    const colon = head.lastIndexOf(': ')
    if (colon > 0) {
      return {
        kind: 'move',
        label: head.slice(0, colon).trim(),
        from: head.slice(colon + 2).trim(),
        to,
      }
    }
  }
  const colon = text.indexOf(': ')
  if (colon > 0) {
    return {
      kind: 'note',
      label: text.slice(0, colon).trim(),
      note: text.slice(colon + 2).trim(),
    }
  }
  return { kind: 'text', text }
}
