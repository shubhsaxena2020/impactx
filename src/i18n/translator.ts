// DOM translation layer: swaps exact English UI strings for Hindi without touching component code.
// Original text is kept in WeakMaps so switching back restores English exactly.

export type Dict = Record<string, string>

/** Simple number templates that are cheaper to express as rules than as dictionary keys. */
const RULES: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^([\d,]+) projects? found$/i, (m) => `${m[1]} परियोजनाएँ मिलीं`],
  [/^([\d,]+) projects?$/i, (m) => `${m[1]} परियोजनाएँ`],
  [/^([\d,]+) hours?$/i, (m) => `${m[1]} घंटे`],
  [/^([\d,]+) hrs?$/i, (m) => `${m[1]} घंटे`],
  [/^([\d,]+) (?:volunteers?|people)$/i, (m) => `${m[1]} स्वयंसेवक`],
  [/^([\d,]+) km$/i, (m) => `${m[1]} किमी`],
  [/^([\d,]+) shifts?$/i, (m) => `${m[1]} शिफ्ट`],
  [/^([\d,]+) (?:places?|spots?|seats?)$/i, (m) => `${m[1]} जगहें`],
  [/^([\d,]+) days?$/i, (m) => `${m[1]} दिन`],
  [/^([\d,]+) days? ago$/i, (m) => `${m[1]} दिन पहले`],
  [/^([\d,]+) (?:mins?|minutes?)$/i, (m) => `${m[1]} मिनट`],
  [/^([\d,]+)% match$/i, (m) => `${m[1]}% मेल`],
  [/^([\d,]+) new$/i, (m) => `${m[1]} नए`],
]

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

interface Template {
  re: RegExp
  value: string
  loose: boolean
}

export interface Translate {
  (text: string): string
}

/** Builds a pure string translator (exact -> case-insensitive -> `{n}` templates -> numeric rules). */
export function makeTranslate(dict: Dict): Translate {
  const exact = new Map<string, string>()
  const lower = new Map<string, string>()
  const templates: Template[] = []
  for (const [k, v] of Object.entries(dict)) {
    if (!v) continue
    const key = norm(k)
    if (/\{\d+\}/.test(key)) {
      const literal = key.replace(/\{\d+\}/g, '')
      if (literal.replace(/[^A-Za-z]/g, '').length < 2) continue
      const pattern = key
        .split(/(\{\d+\})/)
        .map((part) => (/^\{\d+\}$/.test(part) ? '(.*?)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        .join('')
      templates.push({ re: new RegExp('^' + pattern + '$', 's'), value: v, loose: literal.replace(/[^A-Za-z]/g, '').length < 8 })
      // Templates also feed a literal-key fallback only through the regex above.
      continue
    }
    exact.set(key, v)
    if (!lower.has(key.toLowerCase())) lower.set(key.toLowerCase(), v)
  }
  // Longest literal first so specific templates beat generic ones.
  templates.sort((a, b) => b.re.source.length - a.re.source.length)
  const lookup = (s: string, depth: number): string | undefined => {
    const hit = exact.get(s) ?? lower.get(s.toLowerCase())
    if (hit) return hit
    for (const [re, fn] of RULES) {
      const m = s.match(re)
      if (m) return fn(m)
    }
    for (const t of templates) {
      const m = s.match(t.re)
      if (!m) continue
      // Templates with almost no fixed text only match short, sentence-free captures.
      if (t.loose && m.slice(1).some((c) => !/^[^.!?]{0,40}$/.test(c))) continue
      return t.value.replace(/\{(\d+)\}/g, (_, i) => {
        const part = m[Number(i) + 1] ?? ''
        const inner = depth < 2 && part.trim() ? lookup(norm(part), depth + 1) : undefined
        return inner ?? part
      })
    }
    return undefined
  }
  return (text: string) => {
    const n = norm(text)
    if (!n || !/[A-Za-z]/.test(n)) return text
    const out = lookup(n, 0)
    if (!out) return text
    const lead = text.match(/^\s*/)![0]
    const trail = text.match(/\s*$/)![0]
    return lead + out + trail
  }
}

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description', 'aria-roledescription'] as const
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'TEXTAREA', 'NOSCRIPT', 'CANVAS'])
const BUTTON_INPUT = /^(button|submit|reset)$/i

/** Nearest data-no-translate wins over an outer data-translate and vice versa. */
function blocked(el: Element | null, attr = false): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (!(attr && n === el) && SKIP_TAGS.has(n.tagName.toUpperCase())) return true
    if (n.hasAttribute('data-translate')) return false
    if (n.hasAttribute('data-no-translate')) return true
    if ((n as HTMLElement).isContentEditable) return true
  }
  return false
}

interface Saved {
  orig: string
  set: string
}

export interface Translator {
  start(): void
  stop(): void
  /** Re-run a full pass (used after route changes in tests). */
  flush(): void
}

export function createTranslator(dict: Dict, doc: Document = document): Translator {
  const translate = makeTranslate(dict)
  const texts = new WeakMap<Node, Saved>()
  const attrs = new WeakMap<Element, Map<string, Saved>>()
  let observer: MutationObserver | null = null
  let queue = new Set<Node>()
  let raf = 0
  let running = false

  const doText = (node: Text) => {
    if (blocked(node.parentElement)) return
    const cur = node.nodeValue ?? ''
    const saved = texts.get(node)
    const orig = saved && saved.set === cur ? saved.orig : cur
    const next = translate(orig)
    if (next === orig) {
      if (saved) texts.delete(node)
      return
    }
    texts.set(node, { orig, set: next })
    if (cur !== next) node.nodeValue = next
  }
  const doAttr = (el: Element, name: string) => {
    if (!el.hasAttribute(name) || blocked(el, true)) return
    const cur = el.getAttribute(name) ?? ''
    const map = attrs.get(el) ?? new Map<string, Saved>()
    const saved = map.get(name)
    const orig = saved && saved.set === cur ? saved.orig : cur
    const next = translate(orig)
    if (next === orig) {
      map.delete(name)
      return
    }
    map.set(name, { orig, set: next })
    attrs.set(el, map)
    if (cur !== next) el.setAttribute(name, next)
  }
  const doElement = (el: Element) => {
    for (const a of ATTRS) doAttr(el, a)
    if (el.tagName === 'INPUT' && BUTTON_INPUT.test((el as HTMLInputElement).type)) doAttr(el, 'value')
  }
  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return doText(root as Text)
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
    if (root.nodeType === Node.ELEMENT_NODE) doElement(root as Element)
    const tw = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) doText(n as Text)
      else doElement(n as Element)
    }
  }
  const restoreWalk = (root: Node) => {
    const tw = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n: Node | null = tw.currentNode; n; n = tw.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) {
        const s = texts.get(n)
        if (s && (n as Text).nodeValue === s.set) (n as Text).nodeValue = s.orig
        texts.delete(n)
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        const map = attrs.get(n as Element)
        if (map) {
          for (const [name, s] of map) if ((n as Element).getAttribute(name) === s.set) (n as Element).setAttribute(name, s.orig)
          attrs.delete(n as Element)
        }
      }
    }
  }
  const roots = () => [doc.head, doc.body].filter(Boolean) as Node[]
  const run = () => {
    raf = 0
    if (!running) return
    const batch = queue
    queue = new Set()
    for (const n of batch) if (n.isConnected) walk(n)
    // Anything we just wrote is ours: do not let it trigger another pass.
    observer?.takeRecords()
  }
  const schedule = (n: Node) => {
    queue.add(n)
    if (!raf) raf = requestAnimationFrame(run)
  }
  const onMutations = (records: MutationRecord[]) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach((n) => schedule(n))
      else if (r.type === 'characterData') schedule(r.target)
      else if (r.type === 'attributes') schedule(r.target)
    }
  }
  return {
    start() {
      if (running) return
      running = true
      for (const r of roots()) walk(r)
      observer = new MutationObserver(onMutations)
      for (const r of roots())
        observer.observe(r, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: [...ATTRS, 'value'],
        })
      observer.takeRecords()
    },
    stop() {
      running = false
      observer?.disconnect()
      observer = null
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      queue = new Set()
      for (const r of roots()) restoreWalk(r)
    },
    flush() {
      if (!running) return
      for (const r of roots()) walk(r)
      observer?.takeRecords()
    },
  }
}
