import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { OtpInput } from './OtpInput.tsx'

function Harness({ onComplete }: { onComplete?: (value: string) => void }) {
  const [value, setValue] = useState('')
  return <OtpInput value={value} onChange={setValue} onComplete={onComplete} />
}

const box = (position: number) => screen.getByLabelText(`Digit ${position} of 6`)

describe('OtpInput', () => {
  it('renders one box per digit and focuses the first on mount', () => {
    render(<Harness />)

    expect(screen.getAllByRole('textbox')).toHaveLength(6)
    expect(box(1)).toHaveFocus()
  })

  it('advances focus as digits are typed and reports completion once', async () => {
    const onComplete = vi.fn()
    const user = userEvent.setup()
    render(<Harness onComplete={onComplete} />)

    await user.keyboard('123')
    expect(box(1)).toHaveValue('1')
    expect(box(3)).toHaveValue('3')
    expect(box(4)).toHaveFocus()
    expect(onComplete).not.toHaveBeenCalled()

    await user.keyboard('456')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('123456')
  })

  it('ignores non-digit characters', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.keyboard('1a2-3')

    expect(box(1)).toHaveValue('1')
    expect(box(2)).toHaveValue('2')
    expect(box(3)).toHaveValue('3')
    expect(box(4)).toHaveValue('')
  })

  it('fills every box from a pasted code', async () => {
    const onComplete = vi.fn()
    const user = userEvent.setup()
    render(<Harness onComplete={onComplete} />)

    await user.paste('9 8 7-6 5 4')

    expect(box(1)).toHaveValue('9')
    expect(box(6)).toHaveValue('4')
    expect(onComplete).toHaveBeenCalledWith('987654')
  })

  it('moves back and clears the previous digit on Backspace in an empty box', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.keyboard('12')
    await user.keyboard('{Backspace}')

    expect(box(2)).toHaveValue('')
    expect(box(2)).toHaveFocus()

    await user.keyboard('{Backspace}')
    expect(box(1)).toHaveValue('')
    expect(box(1)).toHaveFocus()
  })
})

/** Four independent PIN boxes, starting from `initial`; the latest value is shown for checks. */
function PinHarness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <OtpInput
        value={value}
        onChange={setValue}
        length={4}
        independent
        autoFocus={false}
      />
      <output aria-label="value">{JSON.stringify(value)}</output>
    </>
  )
}

const pinBox = (position: number) => screen.getByLabelText(`Digit ${position} of 4`)
const shown = () => screen.getByLabelText('value').textContent

describe('OtpInput, independent boxes (a PIN)', () => {
  it('deleting a middle digit empties only that box; the later digits stay put', async () => {
    const user = userEvent.setup()
    render(<PinHarness initial="1234" />)

    await user.click(pinBox(2))
    await user.keyboard('{Backspace}')

    expect(pinBox(1)).toHaveValue('1')
    expect(pinBox(2)).toHaveValue('')
    expect(pinBox(3)).toHaveValue('3')
    expect(pinBox(4)).toHaveValue('4')
    expect(shown()).toBe('"1 34"')
  })

  it('Delete empties the focused box only', async () => {
    const user = userEvent.setup()
    render(<PinHarness initial="1234" />)

    await user.click(pinBox(3))
    await user.keyboard('{Delete}')

    expect(pinBox(2)).toHaveValue('2')
    expect(pinBox(3)).toHaveValue('')
    expect(pinBox(4)).toHaveValue('4')
  })

  it('a gap can be filled again, which makes the PIN whole', async () => {
    const user = userEvent.setup()
    render(<PinHarness initial="1 34" />)

    await user.click(pinBox(2))
    await user.keyboard('7')

    expect(pinBox(2)).toHaveValue('7')
    expect(pinBox(3)).toHaveValue('3')
    expect(shown()).toBe('"1734"')
    // Typing moves on to the next box.
    expect(pinBox(3)).toHaveFocus()
  })

  it('typing over a filled box replaces just that digit', async () => {
    const user = userEvent.setup()
    render(<PinHarness initial="1234" />)

    await user.click(pinBox(1))
    await user.keyboard('9')

    expect(shown()).toBe('"9234"')
    expect(pinBox(2)).toHaveFocus()
  })

  it('any box can be clicked, even after an empty one', async () => {
    const user = userEvent.setup()
    render(<PinHarness />)

    await user.click(pinBox(3))
    expect(pinBox(3)).toHaveFocus()
    await user.keyboard('5')

    expect(pinBox(1)).toHaveValue('')
    expect(pinBox(3)).toHaveValue('5')
    expect(shown()).toBe('"  5"')
  })

  it('Backspace in an empty box empties the one before it', async () => {
    const user = userEvent.setup()
    render(<PinHarness initial="12 4" />)

    await user.click(pinBox(3))
    await user.keyboard('{Backspace}')

    expect(pinBox(2)).toHaveValue('')
    expect(pinBox(2)).toHaveFocus()
    expect(pinBox(4)).toHaveValue('4')
    expect(shown()).toBe('"1  4"')
  })

  it('emptying every box gives an empty value', async () => {
    const user = userEvent.setup()
    render(<PinHarness initial="12" />)

    await user.click(pinBox(2))
    await user.keyboard('{Backspace}')
    await user.click(pinBox(1))
    await user.keyboard('{Backspace}')

    expect(shown()).toBe('""')
  })

  it('a pasted PIN fills every box', async () => {
    const user = userEvent.setup()
    render(<PinHarness />)

    await user.click(pinBox(1))
    await user.paste('4821')

    expect(shown()).toBe('"4821"')
  })
})
