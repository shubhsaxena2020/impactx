import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestAgent } from './agent-client'

const request = {
  agent: 'help' as const,
  messages: [
    { role: 'user' as const, content: 'Help my mother with her pension form in Lucknow.' },
  ],
}
afterEach(() => vi.unstubAllGlobals())
describe('requestAgent busy handling', () => {
  it('retries once on 429 and then shows a busy notice with the offline agent', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 429 })
    vi.stubGlobal('fetch', fetchMock)
    const pending = requestAgent(request)
    await vi.advanceTimersByTimeAsync(2000)
    const r = await pending
    vi.useRealTimers()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(r.offline).toBe(true)
    expect(r.notice).toMatch(/busy/i)
  })
  it('uses the offline agent without a busy notice when the server is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502 }))
    const r = await requestAgent(request)
    expect(r.offline).toBe(true)
    expect(r.notice).toBeUndefined()
  })
})
