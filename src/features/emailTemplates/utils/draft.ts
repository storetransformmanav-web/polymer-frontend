import type {
  EmailTemplate,
  EmailTemplateBody,
  EmailTemplateSummary,
} from '../../../lib/api/emailTemplates.ts'
import { formatDate } from '../../../lib/format.ts'

export type DraftField = 'subject' | 'title' | 'text' | 'note' | 'sendTo'

export type Draft = Record<DraftField, string>

export const FIELD_LABELS: Record<DraftField, string> = {
  subject: 'subject',
  title: 'title',
  text: 'text',
  note: 'note',
  sendTo: 'send to',
}

export const savedDraft = (template: EmailTemplate): Draft => ({
  subject: template.subject,
  title: template.title,
  text: template.text,
  note: template.note,
  sendTo: template.sendTo,
})

export const changedFields = (template: EmailTemplate, draft: Draft): DraftField[] => {
  const saved = savedDraft(template)
  return (Object.keys(saved) as DraftField[]).filter(
    (field) =>
      draft[field] !== saved[field] &&
      (field !== 'sendTo' || template.canChooseRecipients),
  )
}

const lines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

/** The fields as the API takes them; the addresses only when the email lets them be chosen. */
export function toBody(
  template: EmailTemplate,
  draft: Draft,
  fields: DraftField[] = ['subject', 'title', 'text', 'note', 'sendTo'],
): EmailTemplateBody {
  const body: EmailTemplateBody = {}
  for (const field of fields) {
    if (field === 'sendTo') {
      if (!template.canChooseRecipients) continue
      body[template.sendToField] = template.sendToIsList
        ? draft.sendTo.split(/[\n,;]+/).flatMap(lines)
        : draft.sendTo
    } else if (field === 'text') {
      body[template.textField] = template.textIsList ? lines(draft.text) : draft.text
    } else {
      body[field] = draft[field]
    }
  }
  return body
}

/** "Edited by … on …", or '' for the original wording. */
export function editedLabel(template: EmailTemplateSummary): string {
  if (template.editedLabel) return template.editedLabel
  if (!template.editedBy && !template.editedAt) return ''
  const by = template.editedBy ? ` by ${template.editedBy}` : ''
  const at = template.editedAt
  const on = at ? ` on ${Number.isNaN(Date.parse(at)) ? at : formatDate(at)}` : ''
  return `Edited${by}${on}`
}
