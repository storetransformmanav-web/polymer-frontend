import {
  useEffect,
  useRef,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react'

export interface OtpInputProps {
  /** Digits entered so far (always contiguous from the first box). */
  value: string
  onChange: (value: string) => void
  /** Called once, as soon as the last box is filled. */
  onComplete?: (value: string) => void
  length?: number
  disabled?: boolean
  invalid?: boolean
  label?: string
  /** Show each digit as a dot (a PIN being chosen, not a code from an email). */
  masked?: boolean
  /** `false`: don't take the focus when the boxes appear (a form with other fields first). */
  autoFocus?: boolean
  /** `tiles`: smaller white boxes with bold digits, sitting together at the left. */
  variant?: 'fill' | 'tiles'
  /** The id of the text that describes the boxes (an error or a hint). */
  describedBy?: string
  /**
   * Stay in the boxes when the last digit is typed (a PIN being chosen in a form), instead of
   * leaving them as a code entry does so its form can be sent.
   */
  keepFocus?: boolean
  /**
   * Every box keeps its own digit (a PIN or code being edited): deleting one empties only that
   * box — the digits after it stay where they are — and any box can be clicked and typed over.
   * An empty box inside the value is a space (`"1 34"`), so the value is complete only when it is
   * `length` digits; trailing empty boxes are left off (`"12"`).
   */
  independent?: boolean
}

/** An empty box in an `independent` value. */
const GAP = ' '
/** The boxes' digits as a value: a gap is a space, trailing gaps are dropped. */
const pack = (slots: string[]) => slots.join('').replace(/ +$/, '')

const BOX =
  'border-border text-text focus:border-accent focus:outline-accent-tint h-12 w-full min-w-0 rounded-lg border text-center text-xl transition-colors outline-none focus:outline-2 disabled:opacity-60'
const VARIANTS = {
  fill: 'bg-surface font-semibold',
  tiles: 'bg-bg max-w-11 font-bold shadow-sm',
}

/**
 * Segmented one-time-code input: one box per digit with auto-advance,
 * backspace navigation, paste, and browser/SMS autofill. Focuses the first
 * empty box on mount and whenever it's cleared or re-enabled, so a retry
 * after a wrong code needs no extra click.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled = false,
  invalid = false,
  label = 'One-time code',
  masked = false,
  autoFocus = true,
  variant = 'fill',
  describedBy,
  keepFocus = false,
  independent = false,
}: OtpInputProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length }, (_, index) => {
    const digit = value[index] ?? ''
    return digit === GAP ? '' : digit
  })
  const complete = (text: string) => text.length === length && /^\d+$/.test(text)

  function focusBox(index: number) {
    boxes.current[Math.max(0, Math.min(index, length - 1))]?.focus()
  }

  // Focus follows the value, after it has rendered: an empty input takes
  // focus (mount, reset after a wrong code, re-enable); otherwise, if the
  // user is inside the group, focus moves to the next box to fill. Doing
  // this after render matters — each box's onFocus guard reads `value`.
  useEffect(() => {
    if (disabled) return
    // Independent boxes move the focus themselves; only an empty value takes it here.
    if (independent) {
      if (autoFocus && value.length === 0) boxes.current[0]?.focus()
      return
    }
    const inGroup = boxes.current.some((box) => box === document.activeElement)
    // A full value being typed over (a pre-filled PIN) keeps the focus where the person is.
    if ((autoFocus && value.length === 0) || (inGroup && value.length < length)) {
      boxes.current[Math.min(value.length, length - 1)]?.focus()
    }
  }, [value, disabled, length, autoFocus, independent])

  function commit(next: string) {
    onChange(next)
    // Only the digit that completes the value leaves the boxes; changing one digit of a value
    // that was already complete keeps editing.
    if (next.length === length && value.length < length) {
      if (!keepFocus) (document.activeElement as HTMLElement | null)?.blur()
      onComplete?.(next)
    }
  }

  /** Independent boxes: sets digits from `index` on, leaving every other box as it is. */
  function placeDigits(index: number, incoming: string) {
    const slots = digits.map((digit) => digit || GAP)
    for (
      let offset = 0;
      offset < incoming.length && index + offset < length;
      offset += 1
    ) {
      slots[index + offset] = incoming[offset] ?? GAP
    }
    const next = pack(slots)
    onChange(next)
    if (complete(next) && !complete(value)) {
      if (!keepFocus) (document.activeElement as HTMLElement | null)?.blur()
      onComplete?.(next)
    }
    return next
  }

  /** Independent boxes: empties one box only (the digits after it stay in their boxes). */
  function clearBox(index: number) {
    const slots = digits.map((digit) => digit || GAP)
    slots[index] = GAP
    onChange(pack(slots))
  }

  function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    let incoming = event.target.value.replace(/\D/g, '')

    if (independent) {
      if (!incoming) {
        clearBox(index)
        return
      }
      // Typing over a filled box yields "<old><new>" (or "<new><old>"): keep the new digit.
      if (digits[index] && incoming.length === 2) {
        incoming = incoming[0] === digits[index] ? incoming[1] : incoming[0]
      }
      placeDigits(index, incoming)
      // On to the next box, ready to type (over) it.
      if (index + incoming.length < length) focusBox(index + incoming.length)
      return
    }

    if (!incoming) {
      // The digit in this box was deleted: close the gap.
      onChange(value.slice(0, index) + value.slice(index + 1))
      return
    }

    // Typing over an already-filled box yields "<old><new>" — keep the new one.
    if (digits[index] && incoming.length === 2) {
      incoming = incoming[0] === digits[index] ? incoming[1] : incoming[0]
    }

    // One typed digit replaces just this box; multiple (autofill) overwrite from here.
    const tail = incoming.length === 1 ? value.slice(index + 1) : ''
    commit((value.slice(0, index) + incoming + tail).slice(0, length))
    // Typing over a complete value: on to the next box, ready to type over it too.
    if (value.length === length && incoming.length === 1) focusBox(index + 1)
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (independent) {
      if (event.key === 'Backspace' && !digits[index] && index > 0) {
        // An empty box: Backspace goes back and empties the box before it.
        event.preventDefault()
        clearBox(index - 1)
        focusBox(index - 1)
      } else if (event.key === 'Delete') {
        event.preventDefault()
        clearBox(index)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        focusBox(index - 1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        focusBox(index + 1)
      }
      return
    }
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault()
      onChange(value.slice(0, index - 1))
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusBox(index - 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusBox(Math.min(index + 1, value.length))
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    if (independent) {
      // A whole PIN or code fills every box; a shorter one fills from the box pasted into.
      const start = pasted.length === length ? 0 : index
      placeDigits(start, pasted)
      focusBox(Math.min(start + pasted.length, length - 1))
    } else commit(pasted)
  }

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      className="flex gap-2"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            boxes.current[index] = element
          }}
          type={masked ? 'password' : 'text'}
          inputMode="numeric"
          pattern="\d*"
          // Only an emailed code may be filled in by the browser, never a PIN being chosen. A
          // masked box is a password-type field, which browsers fill with the saved sign-in
          // password (three dots already typed) unless told it is a new one; password managers
          // are asked to leave it alone too.
          autoComplete={
            masked ? 'new-password' : index === 0 && autoFocus ? 'one-time-code' : 'off'
          }
          data-1p-ignore={masked || undefined}
          data-lpignore={masked || undefined}
          data-form-type={masked ? 'other' : undefined}
          aria-label={`Digit ${index + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          value={digit}
          disabled={disabled}
          className={`${BOX} ${VARIANTS[variant]} ${invalid ? 'border-danger' : ''}`}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => {
            // Never land past the first empty box, so the value stays contiguous (independent
            // boxes can be filled in any order).
            if (!independent && index > value.length) focusBox(value.length)
            else event.target.select()
          }}
        />
      ))}
    </div>
  )
}
