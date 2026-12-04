import type { AxiosAdapter, AxiosResponse } from 'axios'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  apiClient,
  endSessionRequests,
  setSessionActive,
  setUnauthorizedHandler,
} from './client.ts'

/** A request that stays open until the test answers it. */
function held() {
  let answer!: (status: number, data?: unknown) => void
  let sent!: () => void
  const started = new Promise<void>((resolve) => (sent = resolve))
  const adapter = vi.fn<AxiosAdapter>(
    (config) =>
      new Promise((resolve, reject) => {
        sent()
        answer = (status, data = {}) => {
          const response = { status, data, config, headers: {}, statusText: '' }
          if (status < 400) resolve(response as AxiosResponse)
          else
            reject(
              new AxiosError('x', 'ERR', config, undefined, response as AxiosResponse),
            )
        }
      }),
  )
  return { adapter, started, answer: (s: number, d?: unknown) => answer(s, d) }
}

describe('requests and the session they belong to', () => {
  const ended = vi.fn()

  beforeEach(() => {
    ended.mockReset()
    setSessionActive(true)
    setUnauthorizedHandler(ended)
  })
  afterEach(() => {
    setSessionActive(false)
    setUnauthorizedHandler(null)
  })

  it('drops an answer that arrives after the session was left', async () => {
    const request = held()
    const result = apiClient.get('/customers', { adapter: request.adapter })
    await request.started

    endSessionRequests()
    request.answer(200, { items: ['private'] })

    await expect(result).rejects.toMatchObject({ code: 'ERR_SESSION_CHANGED' })
  })

  it('does not let a late 401 end the next session', async () => {
    const request = held()
    const result = apiClient.get('/orders', { adapter: request.adapter })
    await request.started

    endSessionRequests()
    request.answer(401)

    await expect(result).rejects.toMatchObject({ status: 401 })
    expect(ended).not.toHaveBeenCalled()
  })

  it('ends the session on a 401 that belongs to it', async () => {
    const request = held()
    const result = apiClient.get('/orders', { adapter: request.adapter })
    await request.started

    request.answer(401, { message: 'Please sign in again.' })

    await expect(result).rejects.toMatchObject({ status: 401 })
    expect(ended).toHaveBeenCalledWith('Please sign in again.')
  })

  it('treats a 401 from signing in as a wrong code, not a dead session', async () => {
    const request = held()
    const result = apiClient.post('/auth/otp/verify', {}, { adapter: request.adapter })
    await request.started

    request.answer(401, { message: 'That code is not right.' })

    await expect(result).rejects.toMatchObject({ message: 'That code is not right.' })
    expect(ended).not.toHaveBeenCalled()
  })

  it('does not hand the next person the answer to the last one’s change', async () => {
    const first = held()
    const second = held()
    const old = apiClient.post('/orders', { a: 1 }, { adapter: first.adapter })
    old.catch(() => undefined)
    await first.started

    endSessionRequests()
    const fresh = apiClient.post('/orders', { a: 1 }, { adapter: second.adapter })
    await second.started

    first.answer(200)
    second.answer(200, { ok: true })
    await expect(fresh).resolves.toEqual({ ok: true })
  })
})
