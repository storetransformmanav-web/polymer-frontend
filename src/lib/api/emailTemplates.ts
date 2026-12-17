import { ApiError } from './ApiError.ts'
import { firstPersonName } from '../personName.ts'

/**
 * HRMS → Email templates: the answers of `/email-templates`. Only the endpoints are documented,
 * not their field names, so each value is read under the names it is likely to have. Check the
 * real answers in the Network tab; a different spelling is one line here.
 */

export interface EmailTemplateSummary {
  key: string
  name: string
  /** When it is sent, and who gets it — the backend's words. */
  when: string
  who: string
  title: string
  subject: string
  enabled: boolean
  canSwitchOff: boolean
  /** The field a switch change is sent in (the one the answer used). */
  switchField: string
  editedLabel: string
  editedBy: string
  editedAt: string
}

export interface EmailTemplateGroup {
  id: 'staff' | 'admin'
  label: string
  items: EmailTemplateSummary[]
}

export interface EmailTemplateList {
  ready: boolean
  /** Whether the server can send email; null when the answer doesn't say. */
  configured: boolean | null
  message: string
  groups: EmailTemplateGroup[]
}

export interface EmailPlaceholder {
  /** What is typed into the text. */
  token: string
  label: string
}

export interface EmailTemplate extends EmailTemplateSummary {
  ready: boolean
  text: string
  note: string
  /** The API sends `text` as a list of paragraphs, so it is sent back as one. */
  textIsList: boolean
  /** The field the text came in, so it goes back under the same name. */
  textField: string
  placeholders: EmailPlaceholder[]
  fixedPart: string
  canChooseRecipients: boolean
  /** One address per line, the field they came in, and whether it was a list. */
  sendTo: string
  sendToField: string
  sendToIsList: boolean
}

/** The body of a `PATCH` (only what changed) or of a preview (the unsaved fields). */
export type EmailTemplateBody = Record<string, string | string[] | boolean>

export interface EmailPreview {
  subject: string
  html: string
}

type Data = Record<string, unknown>

const isData = (value: unknown): value is Data =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const asData = (value: unknown): Data => (isData(value) ? value : {})

function first(source: Data, ...names: string[]): unknown {
  for (const name of names) {
    const value = source[name]
    if (value !== undefined && value !== null) return value
  }
  return undefined
}

/** A value as one string: a list becomes one line per entry. */
function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join('\n')
  if (isData(value)) return Object.values(value).map(asText).filter(Boolean).join('\n')
  return ''
}

const text = (source: Data, ...names: string[]) => asText(first(source, ...names))

/** The answer itself, or what it wraps in `result` / `data`. */
function body(data: unknown): Data {
  const answer = asData(data)
  const inner = first(answer, 'result', 'data')
  return isData(inner) ? { ...answer, ...inner } : answer
}

const unexpected = (what: string) =>
  new ApiError(`The ${what} answer was not in the expected form.`)

function readSummary(value: unknown): EmailTemplateSummary | null {
  const source = asData(value)
  const key = text(source, 'key', 'template_key', 'code')
  if (!key) return null
  const switchField =
    ['enabled', 'is_enabled', 'is_on', 'on', 'active'].find(
      (name) => typeof source[name] === 'boolean',
    ) ?? 'enabled'
  return {
    key,
    name: text(source, 'name', 'label') || key,
    when: text(source, 'when_sent', 'when', 'sent_when', 'trigger', 'description'),
    who: text(source, 'who_gets_it', 'who', 'recipient', 'recipients_label', 'sent_to'),
    title: text(source, 'title'),
    subject: text(source, 'subject'),
    enabled: source[switchField] !== false,
    canSwitchOff: source.can_switch_off !== false,
    switchField,
    editedLabel: text(source, 'edited_label'),
    editedBy: firstPersonName(
      source.edited_by_name,
      source.edited_by,
      source.updated_by_name,
      source.updated_by,
    ),
    editedAt: text(source, 'edited_at', 'updated_at'),
  }
}

const readItems = (value: unknown) =>
  (Array.isArray(value) ? value : []).map(readSummary).filter((item) => item !== null)

const isAdminGroup = (value: string) => /admin|\bhr\b|_hr/i.test(value)

const GROUP_LABELS = { staff: 'Sent to staff', admin: 'Sent to admin & HR' } as const

export function readEmailTemplateList(data: unknown): EmailTemplateList {
  const answer = body(data)
  const ready = answer.ready !== false
  const found: Record<'staff' | 'admin', EmailTemplateSummary[]> = {
    staff: [],
    admin: [],
  }
  const labels: Record<'staff' | 'admin', string> = { ...GROUP_LABELS }

  if (Array.isArray(answer.groups)) {
    for (const value of answer.groups) {
      const group = asData(value)
      const label = text(group, 'label', 'title', 'name')
      const id = isAdminGroup(`${text(group, 'key', 'group', 'id')} ${label}`)
        ? 'admin'
        : 'staff'
      if (label) labels[id] = label
      found[id].push(...readItems(first(group, 'templates', 'items', 'emails')))
    }
  } else {
    found.staff = readItems(first(answer, 'staff', 'sent_to_staff', 'to_staff'))
    found.admin = readItems(
      first(answer, 'admin', 'admin_hr', 'sent_to_admin', 'to_admin'),
    )
    const flat = first(answer, 'templates', 'items')
    if (Array.isArray(flat)) {
      for (const value of flat) {
        const item = readSummary(value)
        const group = text(asData(value), 'group', 'audience', 'category')
        if (item) found[isAdminGroup(group) ? 'admin' : 'staff'].push(item)
      }
    }
  }

  const groups = (['staff', 'admin'] as const)
    .filter((id) => found[id].length > 0)
    .map((id) => ({ id, label: labels[id], items: found[id] }))
  if (ready && groups.length === 0) throw unexpected('email templates')
  const configured = first(
    answer,
    'email_configured',
    'mail_configured',
    'smtp_configured',
    'configured',
  )
  return {
    ready,
    configured: typeof configured === 'boolean' ? configured : null,
    message: text(answer, 'message'),
    groups,
  }
}

function readPlaceholders(value: unknown): EmailPlaceholder[] {
  const entries = Array.isArray(value)
    ? value.map((entry) =>
        isData(entry)
          ? {
              name: text(entry, 'token', 'placeholder', 'key', 'name'),
              label: text(entry, 'label', 'description'),
            }
          : { name: asText(entry), label: '' },
      )
    : Object.entries(asData(value)).map(([name, label]) => ({
        name,
        label: asText(label),
      }))
  // A bare word is wrapped in braces; anything already marked up is inserted as sent.
  return entries
    .filter((entry) => entry.name)
    .map(({ name, label }) => ({
      token: /^\w+$/.test(name) ? `{{${name}}}` : name,
      label,
    }))
}

/** The template in a `GET`, or in a write's answer; null when the answer carries none. */
function findTemplate(data: unknown): EmailTemplate | null {
  const answer = body(data)
  const wrapped = first(answer, 'template', 'email_template')
  const source = isData(wrapped) ? wrapped : answer
  const summary = readSummary(source)
  if (!summary || !('subject' in source)) return null
  const textField = 'text' in source || !('body' in source) ? 'text' : 'body'
  const lines = source[textField]
  const sendToField =
    ['send_to', 'recipients', 'to_addresses'].find((name) => name in source) ?? 'send_to'
  const sendTo = source[sendToField]
  return {
    ...summary,
    ready: (source.ready ?? answer.ready) !== false,
    text: asText(lines),
    note: text(source, 'note'),
    textIsList: Array.isArray(lines),
    textField,
    placeholders: readPlaceholders(source.placeholders),
    fixedPart: text(source, 'fixed_part'),
    canChooseRecipients: source.can_choose_recipients === true,
    sendTo: asText(sendTo),
    sendToField,
    sendToIsList: typeof sendTo !== 'string',
  }
}

export function readEmailTemplate(data: unknown): EmailTemplate {
  const template = findTemplate(data)
  if (!template) throw unexpected('email template')
  return template
}

export function readEmailPreview(data: unknown): EmailPreview {
  const answer = body(data)
  const inner = isData(answer.preview) ? answer.preview : answer
  const html = text(inner, 'html')
  if (!html) throw unexpected('email preview')
  return { html, subject: text(inner, 'subject') }
}

export function readEmailWrite(data: unknown): { message: string } {
  return { message: text(body(data), 'message') }
}
