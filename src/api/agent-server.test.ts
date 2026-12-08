/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { allowRequest, providerConfig } from '../../api/agent'

describe('server provider and rate boundaries', () => {
  it('selects an explicitly configured compatible provider before the gateway', () => {
    expect(providerConfig({})).toBeNull()
    expect(providerConfig({ LLM_BASE_URL: 'http://localhost/v1', AI_GATEWAY_API_KEY: 'test' })).toEqual({ kind: 'compatible', model: 'cc/claude-sonnet-5-5' })
    expect(providerConfig({ VERCEL_OIDC_TOKEN: 'test', AI_MODEL: 'openai/custom' })).toEqual({ kind: 'gateway', model: 'openai/custom' })
  })
  it('limits an IP independently and reopens after one minute', () => {
    for (let i = 0; i < 20; i++) expect(allowRequest('test-rate-ip', 1000)).toBe(true)
    expect(allowRequest('test-rate-ip', 1001)).toBe(false)
    expect(allowRequest('another-ip', 1001)).toBe(true)
    expect(allowRequest('test-rate-ip', 61000)).toBe(true)
  })
})
