import type { ReturnRecord } from '../../../lib/api/returns.ts'

/** Which screen the order page's Returns tab shows. */
export type ReturnScreen =
  | { kind: 'list' }
  | { kind: 'return' }
  | { kind: 'refund' }
  | { kind: 'process'; record: ReturnRecord }

export const RETURN_LIST_SCREEN: ReturnScreen = { kind: 'list' }
