import { env } from '../config/env.ts'

/**
 * Which part of an answer did not fit its schema (` (items.0.available: expected number)`). It
 * describes the backend's data, so it is only added while developing, never on the live site.
 */
export function schemaDetail(
  issue: { path: PropertyKey[]; message: string } | undefined,
): string {
  if (!env.isDev || !issue || issue.path.length === 0) return ''
  return ` (${issue.path.map(String).join('.')}: ${issue.message})`
}

/**
 * The backend passes the store's error on as a dump (`[{'message': '…', 'locations': …}]`).
 * This pulls out the first human-readable message, or returns the text as it came.
 */
export function readableSyncError(raw: string): string {
  const single = /'message':\s*'((?:[^'\\]|\\.)*)'/.exec(raw)
  const double = /"message":\s*"((?:[^"\\]|\\.)*)"/.exec(raw)
  const match = single ?? double
  return match ? match[1].replace(/\\(['"])/g, '$1') : raw
}

/** Text that describes the server's insides: a stack trace, an exception, SQL or a raw dump. */
const INTERNAL_DETAIL =
  /Traceback|File "|\w(?:Error|Exception)\b|sqlalchemy|psycopg|\bSELECT\b[\s\S]+\bFROM\b|^\s*[[{]/
const MAX_REASON = 300

/** A failure reason the backend stored, made safe to show to the person using the app. */
export function plainReason(raw: string): string {
  const reason = readableSyncError(raw).trim()
  if (INTERNAL_DETAIL.test(reason)) return 'The server ran into a problem.'
  return reason.length > MAX_REASON ? `${reason.slice(0, MAX_REASON)}…` : reason
}
