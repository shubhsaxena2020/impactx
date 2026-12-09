// Saathi's voice (ported from Turant): natural Indian neural voices from the site's /api/tts (Microsoft neural voices), one sentence
// group at a time, the next one fetched while the current one plays. Any failure (no /api in the Docker build, no
// network, autoplay blocked) returns false and the phone's built-in voice speaks instead. `?voice=device` turns it off.

const MAX_CHARS = 380;

/** Split into pieces of whole sentences, each short enough for one request. */
export function voiceChunks(text: string): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[.?!।])\s+/);
  const out: string[] = [];
  for (const s of sentences) {
    if (!s) continue;
    const last = out[out.length - 1];
    // the first sentence goes alone: Saathi starts speaking sooner while the rest is fetched
    if (last && out.length > 1 && last.length + s.length + 1 <= MAX_CHARS) out[out.length - 1] = last + ' ' + s;
    else if (last && out.length === 1 && last.length < 25 && last.length + s.length + 1 <= MAX_CHARS) out[0] = last + ' ' + s;
    else for (let i = 0; i < s.length; i += MAX_CHARS) out.push(s.slice(i, i + MAX_CHARS));
  }
  return out;
}

const forcedOff = () => {
  try {
    return new URLSearchParams(location.search).get('voice') === 'device';
  } catch {
    return false;
  }
};

class NeuralVoice {
  private off = false;
  private fails = 0;
  private el: HTMLAudioElement | null = null;
  private cache = new Map<string, Promise<string | null>>();
  private stopCurrent: (() => void) | null = null;

  usable(): boolean {
    return !this.off && typeof window !== 'undefined' && typeof Audio !== 'undefined' && /^https?:$/.test(location.protocol) && !forcedOff();
  }

  private url(text: string, lang: string): Promise<string | null> {
    const key = lang + '|' + text;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const p = fetch(`/api/tts?l=${encodeURIComponent(lang)}&t=${encodeURIComponent(text)}`, { headers: { 'x-sevasetu': '1' }, signal: AbortSignal.timeout(7000) })
      .then(async (r) => {
        // the Docker build has no /api: nginx answers with the app's index.html
        if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('audio/')) return null;
        return URL.createObjectURL(await r.blob());
      })
      .catch(() => null);
    this.cache.set(key, p);
    p.then((u) => {
      if (!u) this.cache.delete(key);
    });
    if (this.cache.size > 40) {
      const [oldKey, oldUrl] = this.cache.entries().next().value as [string, Promise<string | null>];
      this.cache.delete(oldKey);
      void oldUrl.then((u) => u && URL.revokeObjectURL(u));
    }
    return p;
  }

  private playUrl(src: string): Promise<boolean> {
    return new Promise((resolve) => {
      const el = (this.el ??= new Audio());
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        el.onended = el.onerror = null;
        this.stopCurrent = null;
        resolve(ok);
      };
      const guard = setTimeout(() => finish(true), 45000);
      this.stopCurrent = () => {
        el.pause();
        finish(true);
      };
      // lets the UI show when the voice starts
      el.onplaying = () => window.dispatchEvent(new Event('sevasetu-voice-start'));
      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      el.src = src;
      el.play().catch(() => finish(false)); // autoplay blocked: let the device voice try
    });
  }

  /** Speak `text`. Resolves true when spoken (or cancelled), false when the device voice should speak instead. */
  async play(text: string, lang: string, cancelled: () => boolean): Promise<boolean> {
    const parts = voiceChunks(text);
    if (!parts.length) return true;
    let next = this.url(parts[0], lang);
    for (let i = 0; i < parts.length; i++) {
      const src = await next;
      if (cancelled()) return true;
      if (!src) {
        if (++this.fails >= 2) this.off = true;
        return i > 0;
      }
      if (i + 1 < parts.length) next = this.url(parts[i + 1], lang);
      const ok = await this.playUrl(src);
      if (cancelled()) return true;
      if (!ok) return i > 0;
    }
    this.fails = 0;
    return true;
  }

  stop(): void {
    this.stopCurrent?.();
  }

  /** Start fetching the audio for `text` now (the voice call queues sentences before they are spoken). */
  prefetch(text: string, lang: string): void {
    if (this.usable()) for (const p of voiceChunks(text)) void this.url(p, lang);
  }
}

export const neuralVoice = new NeuralVoice();
