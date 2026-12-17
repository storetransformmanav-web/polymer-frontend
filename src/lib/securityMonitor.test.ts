import { AxiosError, type AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as Monitor from './securityMonitor.ts'
import type * as Client from './api/client.ts'

let monitor: typeof Monitor

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  monitor = await import('./securityMonitor.ts')
  window.history.pushState({}, '', '/users/PBP-1029?token=abc')
})

afterEach(() => {
  vi.useRealTimers()
  window.history.pushState({}, '', '/')
})

const types = () => monitor.getSecurityEvents().map((event) => event.type)

describe('security monitor', () => {
  it('blanks ids and drops the query from addresses', () => {
    expect(monitor.blankIds('/hr/employees/PBP-1029?name=Olivia')).toBe(
      '/hr/employees/:id',
    )
    expect(monitor.blankIds('/locks/hippo-bag')).toBe('/locks/:id')
  })

  it('keeps no message, id or name', () => {
    monitor.recordSecurityEvent('script_error', {
      api: '/users/abc-123',
      errorName: 'TypeError: secret 1234',
    })
    const [event] = monitor.getSecurityEvents()
    expect(event.screen).toBe('/users/:id')
    expect(event.api).toBe('/users/:id')
    expect(event.errorName).toBe('TypeErrorsecret')
    expect(JSON.stringify(event)).not.toMatch(/PBP|1029|abc|1234|token/)
  })

  it('records the same event once a minute and keeps at most 50', () => {
    monitor.recordSecurityEvent('forbidden')
    monitor.recordSecurityEvent('forbidden')
    expect(types()).toHaveLength(1)
    vi.advanceTimersByTime(60_000)
    monitor.recordSecurityEvent('forbidden')
    expect(types()).toHaveLength(2)
    for (let i = 0; i < 60; i += 1) {
      vi.advanceTimersByTime(60_000)
      monitor.recordSecurityEvent('forbidden')
    }
    expect(types()).toHaveLength(50)
  })

  it('notes 30 screen changes within 10 seconds, not slower ones', () => {
    for (let i = 0; i < 40; i += 1) {
      vi.advanceTimersByTime(1000)
      monitor.noteNavigation(`/orders/${i}`)
    }
    expect(types()).toEqual([])
    for (let i = 0; i < 30; i += 1) monitor.noteNavigation(`/products/${i}`)
    expect(types()).toEqual(['rapid_navigation'])
  })

  it('notes five rejected inputs within a minute', () => {
    for (let i = 0; i < 4; i += 1) monitor.noteRejectedInput({ status: 422 })
    expect(types()).toEqual([])
    monitor.noteRejectedInput({ status: 422 })
    expect(types()).toEqual(['repeated_validation_failures'])
  })

  it('never throws, even when sending does', () => {
    monitor.setSecuritySender(() => {
      throw new Error('boom')
    })
    expect(() => monitor.recordSecurityEvent('forbidden')).not.toThrow()
  })

  it('catches script errors until stopped', () => {
    const stop = monitor.watchScriptErrors()
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('secret') }))
    expect(monitor.getSecurityEvents()[0]).toMatchObject({
      type: 'script_error',
      errorName: 'TypeError',
    })
    stop()
  })
})

describe('the API client', () => {
  let client: typeof Client
  let status = 200

  beforeEach(async () => {
    client = await import('./api/client.ts')
  })

  const answer = () =>
    client.apiClient.put(
      '/hr/employees/PBP-1029',
      { salary: 1 },
      {
        adapter: async (config) => {
          const error = new AxiosError('failed', undefined, config)
          error.response = { status, data: { message: 'No' }, config } as AxiosResponse
          throw error
        },
      },
    )

  it('records a 403, and a 401 only while signed in, without the body', async () => {
    status = 403
    await expect(answer()).rejects.toThrow('No')
    status = 401
    await expect(answer()).rejects.toThrow('No')
    expect(types()).toEqual(['forbidden'])
    client.setSessionActive(true)
    // As in the app: the handler ends the session the moment it is called.
    client.setUnauthorizedHandler(() => client.setSessionActive(false))
    await expect(answer()).rejects.toThrow('No')
    expect(types()).toEqual(['forbidden', 'unauthorised'])
    expect(monitor.getSecurityEvents()[0]).toMatchObject({
      api: '/hr/employees/:id',
      method: 'PUT',
      status: 403,
    })
    expect(JSON.stringify(monitor.getSecurityEvents())).not.toMatch(/salary|1029/)
    client.setUnauthorizedHandler(null)
  })

  it('records a credential refused in a URL, without its value', async () => {
    await expect(client.apiClient.get('/users?token=abc123')).rejects.toThrow()
    expect(types()).toEqual(['credential_in_url'])
    expect(JSON.stringify(monitor.getSecurityEvents())).not.toContain('abc123')
  })
})

describe('sending', () => {
  async function start(path: string) {
    vi.doMock('../config/env.ts', () => ({
      env: { apiBaseUrl: '/api', securityEventsPath: path, isDev: true },
    }))
    const { apiClient } = await import('./api/client.ts')
    const post = vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('404'))
    const { startSecurityMonitoring } = await import('../app/securityMonitoring.ts')
    return { post, stop: startSecurityMonitoring() }
  }

  afterEach(() => vi.doUnmock('../config/env.ts'))

  it('sends nothing until a path is set', async () => {
    const { post, stop } = await start('')
    monitor.recordSecurityEvent('forbidden')
    expect(post).not.toHaveBeenCalled()
    expect(
      (window as unknown as { securityEvents: () => unknown[] }).securityEvents(),
    ).toHaveLength(1)
    stop()
  })

  it('posts each event, never one about the report itself, at most 50', async () => {
    const { post, stop } = await start('/security/client-events')
    monitor.recordSecurityEvent('forbidden', { api: '/security/client-events' })
    expect(post).not.toHaveBeenCalled()
    for (let i = 0; i < 60; i += 1) {
      vi.advanceTimersByTime(60_000)
      monitor.recordSecurityEvent('forbidden')
    }
    expect(post).toHaveBeenCalledTimes(50)
    stop()
  })
})
