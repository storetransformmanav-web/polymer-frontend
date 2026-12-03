/** While a sync runs, the list on screen is re-read at most this often (and once when it ends). */
export const SYNC_LIST_REFRESH_MS = 10_000

/** The tab is in the background: a repeating check can wait until someone is looking. */
export const isPageHidden = (): boolean => document.visibilityState === 'hidden'
