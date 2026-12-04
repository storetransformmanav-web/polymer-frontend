/**
 * Safety limits for text boxes that have no limit of their own, so a huge paste can't be typed in
 * and sent. They are generous on purpose: where the API names a limit, the box uses that instead,
 * and the backend always has the last word.
 */
export const MAX_TEXT = 2048
export const MAX_LONG_TEXT = 100_000
