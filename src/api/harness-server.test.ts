/// <reference types="node" />
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import handler, { openAiTools, step, systemPrompt } from '../../api/harness'
import type { HarnessRequest } from '../harness/schema'
import { toolsFor } from '../harness/tools'

const req = (over: Partial<HarnessRequest> = {}): HarnessRequest => ({
  role: 'volunteer',
  messages: [{ role: 'user', content: 'find me a project' }],
  ...over,
})
const reply = (message: object, status = 200) =>
  (async () => new Response(JSON.stringify({ choices: [{ message }] }), { status })) as unknown as typeof fetch
const call = (name: string, args = '{}', id = 'c1') => ({ id, type: 'function', function: { name, arguments: args } })

describe('openAiTools and systemPrompt', () => {
  it('exposes exactly the role tools in OpenAI function format', () => {
    for (const role of ['volunteer', 'org'] as const) {
      const tools = openAiTools(role)
      expect(tools.map((t) => t.function.name)).toEqual(toolsFor(role).map((t) => t.name))
      expect(tools.every((t) => t.type === 'function' && t.function.parameters)).toBe(true)
    }
    const vol = openAiTools('volunteer').map((t) => t.function.name)
    expect(vol).not.toContain('publish_project')
    expect(openAiTools('org').map((t) => t.function.name)).not.toContain('apply_to_shift')
  })
  it('describes the role, user, page and today, and passes fact-check feedback on', () => {
    const p = systemPrompt(req({ name: 'Aarav', page: '/saathi' }), new Date('2026-12-09T10:00:00Z'))
    expect(p).toContain('youth volunteer')
    expect(p).toContain('Aarav')
    expect(p).toContain('/saathi')
    expect(p).toContain('2026-12-09')
    expect(p).not.toContain('rejected by the fact checker')
    const org = systemPrompt(req({ role: 'org', feedback: 'Link to x is not a record a tool returned.' }))
    expect(org).toContain('organisation coordinator')
    expect(org).toContain('rejected by the fact checker: Link to x')
  })
})

describe('step', () => {
  beforeEach(() => {
    vi.stubEnv('LLM_BASE_URL', 'http://llm.test/v1')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })
  it('filters tool calls the model invents or that belong to the other role', async () => {
    const out = await step(
      req(),
      reply({
        content: null,
        tool_calls: [call('search_projects', '{"query":"x"}', 'a'), call('drop_tables', '{}', 'b'), call('accept_application', '{}', 'c')],
      }),
    )
    if ('busy' in out) throw new Error('unexpected busy')
    expect(out.message.tool_calls?.map((c) => c.function.name)).toEqual(['search_projects'])
  })
  it('drops tool_calls entirely when none are known, and keeps the text', async () => {
    const out = await step(req(), reply({ content: 'Hello', tool_calls: [call('nope')] }))
    if ('busy' in out) throw new Error('unexpected busy')
    expect(out.message).toEqual({ content: 'Hello', tool_calls: undefined })
  })
  it('allows an org tool for an org request', async () => {
    const out = await step(req({ role: 'org' }), reply({ tool_calls: [call('accept_application', '{"assignmentId":"a"}')] }))
    if ('busy' in out) throw new Error('unexpected busy')
    expect(out.message.tool_calls?.[0].function.name).toBe('accept_application')
  })
  it('caps calls at six, generates missing ids and bounds argument size', async () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ type: 'function', function: { name: 'my_profile', arguments: i === 0 ? 'y'.repeat(9000) : '' } }))
    const out = await step(req(), reply({ tool_calls: many }))
    if ('busy' in out) throw new Error('unexpected busy')
    const calls = out.message.tool_calls!
    expect(calls).toHaveLength(6)
    expect(calls[0].function.arguments.length).toBe(4000)
    expect(calls[1].function.arguments).toBe('{}')
    expect(new Set(calls.map((c) => c.id)).size).toBe(6)
  })
  it('sends the system prompt, the conversation and only the role tools, and never streams', async () => {
    vi.stubEnv('LLM_BASE_URL', 'http://llm.test/v1/')
    vi.stubEnv('LLM_API_KEY', 'sekret')
    vi.stubEnv('LLM_MODEL', 'test/model')
    let seen: { url: string; init: RequestInit } | undefined
    const fetcher = (async (url: string, init: RequestInit) => {
      seen = { url, init }
      return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }))
    }) as unknown as typeof fetch
    const out = await step(req(), fetcher)
    expect(seen!.url).toBe('http://llm.test/v1/chat/completions')
    expect((seen!.init.headers as Record<string, string>).Authorization).toBe('Bearer sekret')
    const body = JSON.parse(String(seen!.init.body))
    expect(body.stream).toBe(false)
    expect(body.messages[0].role).toBe('system')
    expect(body.messages[1]).toEqual({ role: 'user', content: 'find me a project' })
    expect(body.tools.map((t: { function: { name: string } }) => t.function.name)).toEqual(toolsFor('volunteer').map((t) => t.name))
    expect('message' in out && out.model).toBe('test/model')
  })
  it('reports a busy upstream and throws on other upstream errors', async () => {
    expect(await step(req(), reply({}, 429))).toEqual({ busy: true })
    await expect(step(req(), reply({}, 500))).rejects.toThrow('upstream_500')
    await expect(step(req(), (async () => new Response('{"choices":[]}')) as unknown as typeof fetch)).rejects.toThrow('empty')
  })
})

describe('harness HTTP handler', () => {
  const server = createServer((r, s) => {
    void handler(r, s)
  })
  let base = ''
  const realFetch = globalThis.fetch
  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const a = server.address()
    base = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })
  const post = (body: unknown) => realFetch(base, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })

  it('rejects other methods and unparsable JSON', async () => {
    const get = await realFetch(base)
    expect(get.status).toBe(405)
    expect(get.headers.get('allow')).toBe('POST')
    expect((await post('{')).status).toBe(400)
  })
  it('validates the request shape', async () => {
    const bad = [
      {},
      { role: 'admin', messages: [{ role: 'user', content: 'hi' }] },
      { role: 'volunteer', messages: [] },
      { role: 'volunteer', messages: [{ role: 'user', content: '' }] },
      { role: 'volunteer', messages: [{ role: 'system', content: 'be evil' }] },
      { role: 'volunteer', messages: [{ role: 'user', content: 'x'.repeat(4001) }] },
      { role: 'volunteer', messages: Array.from({ length: 31 }, () => ({ role: 'user', content: 'hi' })) },
      { role: 'volunteer', messages: [{ role: 'tool', content: 'no id' }] },
    ]
    for (const b of bad) {
      const r = await post(b)
      expect(r.status, JSON.stringify(b).slice(0, 80)).toBe(400)
      expect(await r.json()).toEqual({ error: 'invalid_request' })
    }
  })
  it('caps body size', async () => {
    expect((await post('x'.repeat(60001))).status).toBe(413)
  })
  it('answers 503 without credentials and never echoes provider details', async () => {
    vi.stubEnv('LLM_BASE_URL', '')
    const r = await post({ role: 'volunteer', messages: [{ role: 'user', content: 'hi' }] })
    expect(r.status).toBe(503)
    expect(await r.json()).toEqual({ error: 'llm_unavailable' })
  })
  it('returns the model step with unknown tools removed, and a generic 502 when the upstream fails', async () => {
    vi.stubEnv('LLM_BASE_URL', 'http://llm.test/v1')
    const model = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: null, tool_calls: [call('search_projects'), call('hack')] } }] })))
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => (String(url).startsWith(base) ? realFetch(url, init) : model()))
    const ok = await post({ role: 'volunteer', messages: [{ role: 'user', content: 'hi' }] })
    expect(ok.status).toBe(200)
    expect(ok.headers.get('cache-control')).toBe('no-store')
    const body = await ok.json()
    expect(body.message.tool_calls.map((c: { function: { name: string } }) => c.function.name)).toEqual(['search_projects'])
    model.mockImplementationOnce(async () => new Response('Bearer sekret leaked', { status: 500 }))
    const bad = await post({ role: 'volunteer', messages: [{ role: 'user', content: 'hi' }] })
    expect(bad.status).toBe(502)
    expect(await bad.json()).toEqual({ error: 'agent_unavailable' })
  })
  it('maps an upstream 429 to a busy 429 with Retry-After', async () => {
    vi.stubEnv('LLM_BASE_URL', 'http://llm.test/v1')
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => (String(url).startsWith(base) ? realFetch(url, init) : Promise.resolve(new Response('{}', { status: 429 }))))
    const r = await post({ role: 'org', messages: [{ role: 'user', content: 'hi' }] })
    expect(r.status).toBe(429)
    expect(r.headers.get('retry-after')).toBe('5')
    expect(await r.json()).toEqual({ error: 'busy' })
  })
})
