import type { AxiosAdapter } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from './api/client.ts'
import type { UploadTarget } from './api/endpoints.ts'
import { sendFileToTarget } from './api/upload.ts'
import { safeMailto, safeUrl } from './safeUrl.ts'

describe('links from data', () => {
  it('refuses an address carrying a user name or password', () => {
    expect(safeUrl('https://shop.example@evil.example/')).toBeNull()
    expect(safeUrl('https://user:secret@example.com/')).toBeNull()
  })

  it('makes an email link only for one plain address', () => {
    expect(safeMailto(' jane@example.com ')).toBe('mailto:jane@example.com')
    for (const bad of [
      'jane@example.com?subject=hi',
      'jane@example.com,eve@example.com',
      'jane@example.com&bcc=eve@example.com',
      'javascript:alert(1)',
      '',
      null,
    ]) {
      expect(safeMailto(bad)).toBeNull()
    }
  })
})

describe('uploaded files', () => {
  it('sends a file only to an https address', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const target: UploadTarget = {
      uploadUrl: 'http://storage.example.com/',
      resourceUrl: 'http://storage.example.com/a.png',
      method: 'POST',
      parameters: [],
    }
    await expect(sendFileToTarget(target, new File(['x'], 'a.png'))).rejects.toThrow(
      /not secure/,
    )
    expect(fetchMock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('the same change sent twice', () => {
  function held() {
    const finish: (() => void)[] = []
    const adapter = vi.fn<AxiosAdapter>(
      (config) =>
        new Promise((resolve) => {
          finish.push(() =>
            resolve({ status: 200, statusText: '', data: {}, headers: {}, config }),
          )
        }),
    )
    return { adapter, finish: () => finish.forEach((done) => done()) }
  }

  it('is sent once, and both callers get the answer', async () => {
    const { adapter, finish } = held()
    const first = apiClient.post('/things', { a: 1 }, { adapter })
    const second = apiClient.post('/things', { a: 1 }, { adapter })
    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    finish()
    await Promise.all([first, second])
    expect(adapter).toHaveBeenCalledTimes(1)
  })

  it('is refused for a change that adds to a figure', async () => {
    const { adapter, finish } = held()
    const options = { adapter, refuseDuplicate: true }
    const first = apiClient.post('/adjust', { delta: 1 }, options)
    await expect(apiClient.post('/adjust', { delta: 1 }, options)).rejects.toThrow(
      /still being sent/,
    )
    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    finish()
    await first
  })
})
