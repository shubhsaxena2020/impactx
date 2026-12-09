// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { createTranslator, makeTranslate } from './translator'
import hi from './hi.json'

const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)))
const settle = async () => {
  await raf()
  await raf()
}

describe('makeTranslate', () => {
  const t = makeTranslate({
    'Sign up': 'साइन अप करें',
    'Posted {0} days ago': '{0} दिन पहले डाली गई',
    'in {0}': '{0} में',
    Education: 'शिक्षा',
    'A project {0} in {1}': '{0} परियोजना, {1} में',
  })
  it('replaces exact strings and keeps surrounding whitespace', () => {
    expect(t('Sign up')).toBe('साइन अप करें')
    expect(t('  Sign   up \n')).toBe('  साइन अप करें \n')
  })
  it('falls back to a case-insensitive match', () => {
    expect(t('SIGN UP')).toBe('साइन अप करें')
  })
  it('fills {n} templates and translates the captured parts', () => {
    expect(t('Posted 3 days ago')).toBe('3 दिन पहले डाली गई')
    expect(t('A project Education in Lucknow')).toBe('शिक्षा परियोजना, Lucknow में')
    expect(t('in Lucknow')).toBe('Lucknow में')
  })
  it('handles simple number rules and leaves dates and unknown text alone', () => {
    expect(t('100 projects found')).toBe('100 परियोजनाएँ मिलीं')
    expect(t('12 hours')).toBe('12 घंटे')
    expect(t('1 hour')).toBe('1 घंटे')
    expect(t('Sunday, 14 December 2026')).toBe('Sunday, 14 December 2026')
    expect(t('Unknown sentence here')).toBe('Unknown sentence here')
    expect(t('2026-12-14')).toBe('2026-12-14')
  })
})

describe('createTranslator', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })
  const dict = { Hello: 'नमस्ते', 'Search projects': 'परियोजनाएँ खोजिए', Go: 'चलिए', 'Save it': 'सेव कीजिए' }

  it('translates text and attributes, then restores English exactly', () => {
    document.body.innerHTML = `<div id="r"><h1>Hello</h1><input placeholder="Search projects"><button aria-label="Go" title="Go">Go</button><input type="submit" value="Save it"><input type="text" value="Hello"></div>`
    const t = createTranslator(dict)
    t.start()
    expect(document.querySelector('h1')!.textContent).toBe('नमस्ते')
    expect(document.querySelector('input')!.getAttribute('placeholder')).toBe('परियोजनाएँ खोजिए')
    const b = document.querySelector('button')!
    expect(b.getAttribute('aria-label')).toBe('चलिए')
    expect(b.getAttribute('title')).toBe('चलिए')
    expect(b.textContent).toBe('चलिए')
    expect(document.querySelector<HTMLInputElement>('input[type=submit]')!.getAttribute('value')).toBe('सेव कीजिए')
    // A text input's value is user data: never touched.
    expect(document.querySelector<HTMLInputElement>('input[type=text]')!.getAttribute('value')).toBe('Hello')
    const before = '<div id="r"><h1>Hello</h1><input placeholder="Search projects"><button aria-label="Go" title="Go">Go</button><input type="submit" value="Save it"><input type="text" value="Hello"></div>'
    t.stop()
    expect(document.body.innerHTML).toBe(before)
  })

  it('skips data-no-translate, code, style, script and textarea, but honours data-translate opt-in', () => {
    document.body.innerHTML = `<div data-no-translate><p id="a">Hello</p><span data-translate id="b">Hello</span></div><code>Hello</code><textarea>Hello</textarea><script>Hello</script><style>Hello</style>`
    const t = createTranslator(dict)
    t.start()
    expect(document.getElementById('a')!.textContent).toBe('Hello')
    expect(document.getElementById('b')!.textContent).toBe('नमस्ते')
    expect(document.querySelector('code')!.textContent).toBe('Hello')
    expect(document.querySelector('textarea')!.value).toBe('Hello')
    expect(document.querySelector('script')!.textContent).toBe('Hello')
    expect(document.querySelector('style')!.textContent).toBe('Hello')
    t.stop()
  })

  it('translates nodes added later and re-translates text that app code changes', async () => {
    document.body.innerHTML = `<div id="r"><p id="p">Hello</p></div>`
    const t = createTranslator(dict)
    t.start()
    const r = document.getElementById('r')!
    const added = document.createElement('p')
    added.textContent = 'Go'
    r.appendChild(added)
    await settle()
    expect(added.textContent).toBe('चलिए')
    // The app replaces the text (as React does on a state change): the new English is translated too.
    document.getElementById('p')!.firstChild!.nodeValue = 'Save it'
    await settle()
    expect(document.getElementById('p')!.textContent).toBe('सेव कीजिए')
    t.stop()
    expect(document.getElementById('p')!.textContent).toBe('Save it')
    expect(added.textContent).toBe('Go')
  })

  it('does not loop on its own mutations', async () => {
    document.body.innerHTML = `<div id="r"><p>Hello</p><p>Go</p><button title="Go">Go</button></div>`
    const t = createTranslator(dict)
    t.start()
    let calls = 0
    const probe = new MutationObserver((recs) => {
      calls += recs.length
    })
    probe.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
    document.getElementById('r')!.appendChild(document.createElement('i')).textContent = 'Hello'
    await settle()
    await settle()
    await settle()
    probe.disconnect()
    // The append (2 records) plus our single translation write; a feedback loop would keep growing.
    expect(calls).toBeLessThan(8)
    const after = document.body.innerHTML
    await settle()
    await settle()
    expect(document.body.innerHTML).toBe(after)
    t.stop()
  })
})

describe('hi.json', () => {
  it('has Devanagari values for every key and no stray empty values', () => {
    const entries = Object.entries(hi as Record<string, string>)
    expect(entries.length).toBeGreaterThan(1000)
    for (const [k, v] of entries) {
      expect(v.trim(), k).not.toBe('')
      expect(/[ऀ-ॿ]/.test(v) || /^[\d\W A-Za-z]+$/.test(v), k).toBe(true)
    }
  })
  it('keeps every {n} placeholder of the key in the value (except plural suffixes)', () => {
    for (const [k, v] of Object.entries(hi as Record<string, string>)) {
      for (const p of new Set(k.match(/\{\d+\}/g) ?? [])) {
        if (new RegExp(`[a-z]${p.replace(/[{}]/g, '\\$&')}`).test(k)) continue // plural "s" suffix slots are dropped in Hindi
        expect(v.includes(p), `${k} -> ${v}`).toBe(true)
      }
    }
  })
})
