/**
 * Opens a date or time box's own picker, so a click anywhere in the box shows it (not only a click
 * on its small icon).
 */
export function openPicker(input: HTMLInputElement) {
  try {
    input.showPicker()
  } catch {
    // The browser has no picker for it, or refused: the box still works by typing.
  }
}
