import { describe, expect, it } from 'vitest'
import { spokenText, yesNo } from './use-voice'
import handler, { VOICES } from '../../api/tts'

describe('spokenText', () => {
  it('keeps link titles and drops sources, list marks and bold', () => {
    expect(spokenText('- **Teach** at [Reading Club](/projects/p-1) (kb:apply-steps)\n- Done')).toBe('Teach at Reading Club Done')
  })
})

describe('yesNo', () => {
  it.each([
    ['yes please', 'yes'],
    ['haan kar do', 'yes'],
    ['हाँ', 'yes'],
    ['ஆம்', 'yes'],
    ['no thanks', 'no'],
    ['नहीं', 'no'],
    ['nahi, mat karo', 'no'],
    ['what time is it', null],
  ])('%s -> %s', (text, want) => expect(yesNo(text)).toBe(want))
})

function call(url: string, headers: Record<string, string> = {}, method = 'GET') {
  const res = { statusCode: 0, headers: {} as Record<string, string>, ended: false, setHeader(k: string, v: string) { this.headers[k] = v }, end() { this.ended = true } }
  const req = { method, url, headers, socket: { remoteAddress: '127.0.0.1' } }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (handler as any)(req, res).then(() => res)
}

describe('/api/tts input checks', () => {
  it('covers the Indian voices', () => {
    for (const l of ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'mr-IN', 'kn-IN', 'gu-IN', 'ml-IN', 'ur-IN']) expect(VOICES[l]).toBeTruthy()
  })
  it('rejects bad method, language, empty or long text, and a missing header', async () => {
    expect((await call('/api/tts?l=hi-IN&t=x', { 'x-sevasetu': '1' }, 'POST')).statusCode).toBe(405)
    expect((await call('/api/tts?l=xx&t=hello', { 'x-sevasetu': '1' })).statusCode).toBe(400)
    expect((await call('/api/tts?l=hi-IN&t=', { 'x-sevasetu': '1' })).statusCode).toBe(400)
    expect((await call(`/api/tts?l=hi-IN&t=${'a'.repeat(501)}`, { 'x-sevasetu': '1' })).statusCode).toBe(400)
    expect((await call('/api/tts?l=hi-IN&t=hello')).statusCode).toBe(403)
  })
})
