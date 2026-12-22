import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import { readNoteList, wasEdited, readNote } from '../../../lib/api/productNotes.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { ProductNotesPanel } from './ProductNotesPanel.tsx'

const notes = readNoteList({
  items: [
    {
      id: 4,
      note: 'Customer prefers the matt finish.',
      pinned: true,
      created_by: 'Kairav',
      created_at: '2026-12-22T10:05:00Z',
      updated_by: 'Kairav',
      updated_at: '2026-12-22T10:05:00Z',
      can_edit: true,
    },
    {
      id: 3,
      note: 'New lead time of 3 weeks.',
      pinned: false,
      created_by: 'Aman Sharma',
      created_at: '2026-12-21T16:40:00Z',
      updated_by: 'Aman Sharma',
      updated_at: '2026-12-22T09:12:00Z',
      can_edit: false,
    },
  ],
  total: 2,
  page: 1,
  total_pages: 1,
})

afterEach(() => vi.restoreAllMocks())

describe('productNotes reader', () => {
  it('counts a note as edited only when updated after it was created', () => {
    expect(wasEdited(notes.items[0]!)).toBe(false)
    expect(wasEdited(notes.items[1]!)).toBe(true)
    expect(wasEdited(readNote({ id: 1, note: 'x' })!)).toBe(false)
  })
})

describe('ProductNotesPanel', () => {
  it('lists the notes in the backend order with the pinned one marked', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    renderWithProviders(<ProductNotesPanel productId="p1" shop="uk" canManage />)

    expect(
      await screen.findByText('Customer prefers the matt finish.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Pinned')).toBeInTheDocument()
    expect(screen.getByText(/Edited by Aman Sharma/)).toBeInTheDocument()
    expect(screen.queryByText(/pinned first, then newest/)).toBeNull()
  })

  it('adds a note only after the button, and keeps the text when it is refused', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    // The pinned note is unpinned first, because only one note can be pinned.
    vi.spyOn(api.products, 'updateNote').mockResolvedValue({
      note: null,
      message: 'Note updated',
    })
    const add = vi
      .spyOn(api.products, 'addNote')
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({ note: null, message: 'Note added' })
    renderWithProviders(<ProductNotesPanel productId="p1" shop="uk" canManage />)
    await screen.findByText('Customer prefers the matt finish.')

    const button = screen.getByRole('button', { name: 'Add note' })
    expect(button).toBeDisabled()
    const box = screen.getByLabelText(/Internal note/)
    await userEvent.type(box, 'Check the carton size')
    await userEvent.click(screen.getByLabelText('Pin this note to the top'))
    expect(add).not.toHaveBeenCalled()

    await userEvent.click(button)
    expect(add).toHaveBeenCalledWith(
      'p1',
      { note: 'Check the carton size', pinned: true },
      'uk',
    )
    expect(box).toHaveValue('Check the carton size')

    await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
    expect(await screen.findByText('Note added')).toBeInTheDocument()
    expect(box).toHaveValue('')
  })

  it('shows no pin button on the pinned note, but edit and delete', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    renderWithProviders(<ProductNotesPanel productId="p1" shop="uk" canManage />)
    await screen.findByText('Customer prefers the matt finish.')

    // Note 4 is pinned and changeable; note 3 is not changeable.
    expect(screen.getByText('Pinned')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Pin note|Unpin note/ })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Edit note' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Delete note' })).toHaveLength(1)
  })

  it('pinning another note first unpins the one that is pinned', async () => {
    const two = readNoteList({
      items: [
        {
          id: 4,
          note: 'Pinned one',
          pinned: true,
          created_by: 'Kairav',
          created_at: '2026-12-22T10:05:00Z',
          updated_at: '2026-12-22T10:05:00Z',
          can_edit: true,
        },
        {
          id: 3,
          note: 'Second one',
          pinned: false,
          created_by: 'Kairav',
          created_at: '2026-12-21T10:05:00Z',
          updated_at: '2026-12-21T10:05:00Z',
          can_edit: true,
        },
      ],
      total: 2,
      page: 1,
      total_pages: 1,
    })
    vi.spyOn(api.products, 'notes').mockResolvedValue(two)
    const calls: string[] = []
    vi.spyOn(api.products, 'updateNote').mockImplementation(async (_p, id, body) => {
      calls.push(`${id}:${String(body.pinned)}`)
      return { note: null, message: 'Note updated' }
    })
    renderWithProviders(<ProductNotesPanel productId="p1" canManage />)
    await screen.findByText('Second one')

    await userEvent.click(screen.getByRole('button', { name: 'Pin note' }))
    expect(await screen.findByText('Note updated')).toBeInTheDocument()
    expect(calls).toEqual(['4:false', '3:true'])
  })

  it('does not pin the new note when the old pin cannot be removed', async () => {
    const two = readNoteList({
      items: [
        {
          id: 4,
          note: 'Pinned one',
          pinned: true,
          created_by: 'Kairav',
          created_at: '2026-12-22T10:05:00Z',
          updated_at: '2026-12-22T10:05:00Z',
          can_edit: true,
        },
        {
          id: 3,
          note: 'Second one',
          pinned: false,
          created_by: 'Kairav',
          created_at: '2026-12-21T10:05:00Z',
          updated_at: '2026-12-21T10:05:00Z',
          can_edit: true,
        },
      ],
      total: 2,
      page: 1,
      total_pages: 1,
    })
    vi.spyOn(api.products, 'notes').mockResolvedValue(two)
    const update = vi
      .spyOn(api.products, 'updateNote')
      .mockRejectedValue(new Error('boom'))
    renderWithProviders(<ProductNotesPanel productId="p1" canManage />)
    await screen.findByText('Second one')
    await userEvent.click(screen.getByRole('button', { name: 'Pin note' }))
    await screen.findByRole('alert')
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith('p1', '4', { pinned: false }, undefined)
  })

  it('unpins the old note before adding a new pinned one', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    const calls: string[] = []
    vi.spyOn(api.products, 'updateNote').mockImplementation(async (_p, id) => {
      calls.push(`unpin ${id}`)
      return { note: null, message: 'Note updated' }
    })
    vi.spyOn(api.products, 'addNote').mockImplementation(async () => {
      calls.push('add')
      return { note: null, message: 'Note added' }
    })
    renderWithProviders(<ProductNotesPanel productId="p1" canManage />)
    await screen.findByText('Customer prefers the matt finish.')
    await userEvent.type(screen.getByLabelText(/Internal note/), 'New pinned')
    await userEvent.click(screen.getByLabelText('Pin this note to the top'))
    expect(screen.getByText(/Only one note can be pinned/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
    expect(await screen.findByText('Note added')).toBeInTheDocument()
    expect(calls).toEqual(['unpin 4', 'add'])
  })

  it('edits the text, saves only when it changed, and keeps it when refused', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    const update = vi
      .spyOn(api.products, 'updateNote')
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({ note: null, message: 'Note updated' })
    renderWithProviders(<ProductNotesPanel productId="p1" canManage />)
    await screen.findByText('Customer prefers the matt finish.')

    await userEvent.click(screen.getByRole('button', { name: 'Edit note' }))
    const save = screen.getByRole('button', { name: 'Save note' })
    expect(save).toBeDisabled()
    const box = screen.getByRole('textbox', { name: 'Edit note' })
    await userEvent.clear(box)
    await userEvent.type(box, 'Matt only')
    await userEvent.click(save)
    expect(update).toHaveBeenCalledWith('p1', '4', { note: 'Matt only' }, undefined)
    expect(box).toHaveValue('Matt only')

    await userEvent.click(screen.getByRole('button', { name: 'Save note' }))
    expect(await screen.findByText('Note updated')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Edit note' })).toBeNull()
  })

  it('discards an edit without sending anything', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    const update = vi.spyOn(api.products, 'updateNote')
    renderWithProviders(<ProductNotesPanel productId="p1" canManage />)
    await screen.findByText('Customer prefers the matt finish.')
    await userEvent.click(screen.getByRole('button', { name: 'Edit note' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Edit note' }), ' more')
    await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(update).not.toHaveBeenCalled()
    expect(screen.getByText('Customer prefers the matt finish.')).toBeInTheDocument()
  })

  it('deletes a note only after the question, and keeps it when refused', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    const remove = vi
      .spyOn(api.products, 'deleteNote')
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({ note: null, message: 'Note deleted' })
    renderWithProviders(<ProductNotesPanel productId="p1" shop="uk" canManage />)
    await screen.findByText('Customer prefers the matt finish.')

    await userEvent.click(screen.getByRole('button', { name: 'Delete note' }))
    expect(remove).not.toHaveBeenCalled()
    expect(screen.getByText('Delete this note?')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(remove).toHaveBeenCalledWith('p1', '4', 'uk')
    expect(screen.getByText('Delete this note?')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByText('Note deleted')).toBeInTheDocument()
    expect(screen.queryByText('Delete this note?')).toBeNull()
  })

  it('cancelling the delete question sends nothing', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    const remove = vi.spyOn(api.products, 'deleteNote')
    renderWithProviders(<ProductNotesPanel productId="p1" canManage />)
    await screen.findByText('Customer prefers the matt finish.')
    await userEvent.click(screen.getByRole('button', { name: 'Delete note' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(remove).not.toHaveBeenCalled()
    expect(screen.queryByText('Delete this note?')).toBeNull()
  })

  it('hides the Add note box without manage access', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(notes)
    renderWithProviders(<ProductNotesPanel productId="p1" canManage={false} />)
    await screen.findByText('Customer prefers the matt finish.')
    expect(screen.queryByRole('button', { name: 'Add note' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit note' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete note' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Pin note|Unpin note/ })).toBeNull()
  })

  it('shows the empty state', async () => {
    vi.spyOn(api.products, 'notes').mockResolvedValue(
      readNoteList({ items: [], total: 0, page: 1, total_pages: 1 }),
    )
    renderWithProviders(<ProductNotesPanel productId="p1" canManage={false} />)
    expect(await screen.findByText('No notes on this product')).toBeInTheDocument()
  })
})
