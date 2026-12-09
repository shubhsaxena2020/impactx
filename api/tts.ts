// /api/tts?l=hi-IN&t=… : Saathi's spoken voice (ported from Turant). Microsoft neural voices, the free voices behind
// Edge's Read Aloud, one calm Indian voice per language. Cloud service, no local model. The browser falls back to the
// device's own voice whenever this fails. Same text -> same audio, so the CDN caches it.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
export const config = { maxDuration: 15 }

export const VOICES: Record<string, string> = {
  'en-IN': 'en-IN-NeerjaNeural',
  'hi-IN': 'hi-IN-SwaraNeural',
  'bn-IN': 'bn-IN-TanishaaNeural',
  'ta-IN': 'ta-IN-PallaviNeural',
  'te-IN': 'te-IN-ShrutiNeural',
  'mr-IN': 'mr-IN-AarohiNeural',
  'kn-IN': 'kn-IN-SapnaNeural',
  'gu-IN': 'gu-IN-DhwaniNeural',
  'ml-IN': 'ml-IN-SobhanaNeural',
  'ur-IN': 'ur-IN-GulNeural',
}

const seen = new Map<string, number[]>()
function tooMany(ip: string) {
  const now = Date.now()
  const mine = (seen.get(ip) ?? []).filter((t) => now - t < 60_000)
  mine.push(now)
  seen.set(ip, mine)
  if (seen.size > 2000) seen.clear()
  return mine.length > 60
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const fail = (status: number) => {
    res.statusCode = status
    res.setHeader('Cache-Control', 'no-store')
    res.end()
  }
  if (req.method !== 'GET') return fail(405)
  const url = new URL(req.url ?? '/', 'http://local')
  const voice = VOICES[url.searchParams.get('l') ?? '']
  const text = (url.searchParams.get('t') ?? '').replace(/[<>&]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!voice || !text || text.length > 500) return fail(400)
  // A custom header: another site's page cannot send it without a CORS preflight, which this route never allows.
  if (req.headers['x-sevasetu'] !== '1') return fail(403)
  const forwarded = req.headers['x-forwarded-for']
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown'
  if (tooMany(ip)) return fail(429)
  const tts = new MsEdgeTTS()
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(text, { rate: '-4%' })
    const chunks: Buffer[] = []
    await new Promise<void>((resolve, reject) => {
      const guard = setTimeout(() => reject(new Error('timeout')), 9000)
      audioStream.on('data', (c: Buffer) => chunks.push(c))
      audioStream.on('end', () => (clearTimeout(guard), resolve()))
      audioStream.on('error', (e: Error) => (clearTimeout(guard), reject(e)))
    })
    const audio = Buffer.concat(chunks)
    if (audio.length < 500) return fail(502)
    res.statusCode = 200
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, immutable')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.end(audio)
  } catch {
    fail(502)
  } finally {
    try {
      tts.close()
    } catch {
      /* already closed */
    }
  }
}
