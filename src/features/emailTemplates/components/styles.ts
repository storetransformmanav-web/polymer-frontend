/** Classes shared by the email templates list and editor. */
export const CARD = 'bg-bg border-border border'

export const PILL =
  'bg-accent-tint text-text-muted inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold'

export const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-bg px-3.5 text-[0.8rem] font-bold transition-colors hover:border-accent disabled:pointer-events-none disabled:opacity-50'

export const PRIMARY_BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-accent text-accent-contrast px-4 text-[0.8rem] font-bold transition-colors hover:bg-accent-hover disabled:pointer-events-none disabled:opacity-50'

export const SEGMENTS = 'border-border inline-flex flex-wrap gap-1 rounded-lg border p-1'

export const segment = (on: boolean) =>
  `cursor-pointer rounded-md border-none px-3 py-1 text-[0.78rem] font-bold transition-colors ${
    on
      ? 'bg-accent text-accent-contrast'
      : 'text-text-muted hover:text-text bg-transparent'
  }`
