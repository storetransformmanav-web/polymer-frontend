import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { ApiError, isRefusal } from './api/ApiError.ts'
import { getErrorMessage, type ErrorBody } from './api/client.ts'
import { plainReason, readableSyncError } from './errorDetail.ts'

describe('what the person is shown when something fails', () => {
  it.each([
    'Traceback (most recent call last): File "app.py", line 3',
    'sqlalchemy.exc.IntegrityError: duplicate key',
    'KeyError: id',
    'SELECT email FROM users WHERE id = 1',
    '{"detail": "internal"}',
  ])('hides server insides: %s', (raw) => {
    expect(plainReason(raw)).toBe('The server ran into a problem.')
  })

  it('keeps an ordinary reason, and reads the store’s dump', () => {
    expect(plainReason('The store is busy.')).toBe('The store is busy.')
    expect(readableSyncError("[{'message': 'Title is too long', 'x': 1}]")).toBe(
      'Title is too long',
    )
    expect(plainReason('a'.repeat(1000)).length).toBeLessThanOrEqual(301)
  })

  it('never shows the body of a 500', () => {
    const error = new AxiosError<ErrorBody>('x')
    error.response = {
      status: 500,
      data: { message: 'column users.secret does not exist' },
    } as AxiosResponse<ErrorBody>
    expect(getErrorMessage(error)).toBe(
      'The server ran into a problem (500). Please try again shortly.',
    )
  })

  it('counts sign-in, permission and rate-limit answers as refusals', () => {
    for (const status of [401, 403, 429]) {
      expect(isRefusal(new ApiError('no', { status }))).toBe(true)
    }
    expect(isRefusal(new ApiError('down', { status: 503 }))).toBe(false)
    expect(isRefusal(new Error('network'))).toBe(false)
  })
})
