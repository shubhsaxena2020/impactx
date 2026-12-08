/// <reference types="node" />
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import handler, { allowRequest, providerConfig } from '../../api/agent'

describe('server provider and rate boundaries', () => {
  it('selects an explicitly configured compatible provider before the gateway', () => {
    expect(providerConfig({})).toBeNull()
    expect(
      providerConfig({ LLM_BASE_URL: 'http://localhost/v1', AI_GATEWAY_API_KEY: 'test' }),
    ).toEqual({ kind: 'compatible', model: 'cc/claude-sonnet-5-5' })
    expect(providerConfig({ VERCEL_OIDC_TOKEN: 'test', AI_MODEL: 'openai/custom' })).toEqual({
      kind: 'gateway',
      model: 'openai/custom',
    })
  })
  it('limits an IP independently and reopens after one minute', () => {
    for (let i = 0; i < 300; i++) expect(allowRequest('test-rate-ip', 1000)).toBe(true)
    expect(allowRequest('test-rate-ip', 1001)).toBe(false)
    expect(allowRequest('another-ip', 1001)).toBe(true)
    expect(allowRequest('test-rate-ip', 61000)).toBe(true)
  })
})

describe('agent HTTP handler', () => {
  const server = createServer((req, res) => {
    void handler(req, res)
  })
  let base = ''
  beforeAll(async () => {
    for (const key of ['LLM_BASE_URL', 'AI_GATEWAY_API_KEY', 'VERCEL_OIDC_TOKEN'])
      vi.stubEnv(key, undefined)
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
  })
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    vi.unstubAllEnvs()
  })
  it('rejects other methods and invalid JSON without calling a model', async () => {
    expect((await fetch(base)).status).toBe(405)
    expect((await fetch(base, { method: 'POST', body: '{' })).status).toBe(400)
    expect(
      (
        await fetch(base, {
          method: 'POST',
          body: JSON.stringify({ agent: 'match', messages: [] }),
        })
      ).status,
    ).toBe(400)
  })
  it('reports unavailable credentials as 503 and never serializes provider secrets', async () => {
    const r = await fetch(base, {
      method: 'POST',
      body: JSON.stringify({ agent: 'match', messages: [{ role: 'user', content: 'Python' }] }),
    })
    expect(r.status).toBe(503)
    expect(await r.json()).toEqual({ error: 'llm_unavailable' })
  })
  it('caps raw body size', async () => {
    expect((await fetch(base, { method: 'POST', body: 'x'.repeat(256001) })).status).toBe(413)
  })
})
