// Hands-free voice for Saathi: browser speech recognition (Chrome / Edge) to hear the user, the neural voice from
// /api/tts (device voice as fallback) to answer. Ported from Turant. No local models.
import { useCallback, useEffect, useRef, useState } from 'react'
import { speech } from './speech'
import type { ListenHandle, SpeechErrorCode } from './speech'

export const VOICE_LANGS = [
  { code: 'hi-IN', label: 'हिंदी' },
  { code: 'en-IN', label: 'English' },
  { code: 'bn-IN', label: 'বাংলা' },
  { code: 'mr-IN', label: 'मराठी' },
  { code: 'gu-IN', label: 'ગુજરાતી' },
  { code: 'ta-IN', label: 'தமிழ்' },
  { code: 'te-IN', label: 'తెలుగు' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ' },
  { code: 'ml-IN', label: 'മലയാളം' },
  { code: 'ur-IN', label: 'اردو' },
] as const
export type VoiceLang = (typeof VOICE_LANGS)[number]['code']

const KEY = 'sevasetu-voice-lang'
export function savedVoiceLang(): VoiceLang {
  try {
    const v = localStorage.getItem(KEY)
    if (v && VOICE_LANGS.some((l) => l.code === v)) return v as VoiceLang
    return localStorage.getItem('sevasetu-lang') === 'hi' || navigator.language.startsWith('hi') ? 'hi-IN' : 'en-IN'
  } catch {
    return 'en-IN'
  }
}

/** Reply text as it should sound: link titles only, no source tags or list marks. */
export function spokenText(reply: string) {
  return reply
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\(?kb:[\w-]+\)?/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const YES = /\b(yes|yeah|yep|ok|okay|confirm|sure|go ahead|haan?|ha|ji|theek|thik|kar do|karo)\b|हाँ|हां|जी|ठीक|कर दो|करो|ஆம்|అవును|হ্যাঁ|होय|હા|ಹೌದು|അതെ|ہاں/i
const NO = /\b(no|nope|cancel|stop|don'?t|nahi|nahin|mat|ruko)\b|नहीं|नही|मत|रुको|रद्द|இல்லை|వద్దు|না|नको|ના|ಬೇಡ|വേണ്ട|نہیں/i
/** "yes", "no" or null for a spoken answer to a confirm card. */
export function yesNo(text: string): 'yes' | 'no' | null {
  const no = NO.test(text)
  const yes = YES.test(text)
  return no ? 'no' : yes ? 'yes' : null
}

export const ERROR_TEXT: Record<SpeechErrorCode, string> = {
  'not-allowed': 'Microphone permission is blocked. Allow it in the browser bar, or type instead.',
  network: 'Speech recognition needs the internet. Type instead.',
  'no-speech': 'I did not hear anything. Tap the mic and speak again.',
  unsupported: 'Voice input needs Chrome or Edge. You can still type.',
  'audio-capture': 'No microphone was found. You can still type.',
  aborted: '',
  other: 'Voice input stopped. Tap the mic to try again.',
}

export type VoiceState = 'idle' | 'listening' | 'speaking'

export function useVoice(lang: VoiceLang) {
  const [state, setState] = useState<VoiceState>('idle')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const handle = useRef<ListenHandle | null>(null)

  const stopAll = useCallback(() => {
    handle.current?.abort()
    handle.current = null
    speech.cancelSpeech()
    setInterim('')
    setState('idle')
  }, [])
  useEffect(() => stopAll, [stopAll])

  /** Listen for one utterance; resolves with the text ('' when nothing usable was heard). */
  const listen = useCallback(
    () =>
      new Promise<string>((resolve) => {
        handle.current?.abort()
        speech.cancelSpeech()
        setError('')
        setInterim('')
        setState('listening')
        let done = false
        const finish = (text: string) => {
          if (done) return
          done = true
          handle.current = null
          setState('idle')
          setInterim('')
          resolve(text.trim())
        }
        handle.current = speech.listen(
          lang,
          {
            onInterim: (t) => setInterim(t),
            onFinal: (t) => finish(t),
            onError: (code) => {
              if (ERROR_TEXT[code]) setError(ERROR_TEXT[code])
              finish('')
            },
            onEnd: () => finish(''),
          },
          { silenceMs: 1800, initialSilenceMs: 9000 },
        )
      }),
    [lang],
  )

  const say = useCallback(
    async (text: string) => {
      const t = spokenText(text)
      if (!t || !speech.canSpeak) return
      setState('speaking')
      try {
        await speech.speak(t.slice(0, 1400), lang)
      } finally {
        setState((s) => (s === 'speaking' ? 'idle' : s))
      }
    },
    [lang],
  )

  return { state, interim, error, setError, listen, say, stopAll, canListen: speech.canListen }
}
