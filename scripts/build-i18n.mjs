// Merges scripts/i18n-parts/*.json into src/i18n/hi.json (sorted, empty values dropped).
import fs from 'node:fs'
import path from 'node:path'
const dir = path.join(import.meta.dirname, 'i18n-parts')
const out = {}
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const part = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  for (const [k, v] of Object.entries(part)) {
    const key = k.replace(/\s+/g, ' ').trim()
    if (!v) continue
    if (out[key] && out[key] !== v) console.warn('conflict', f, key)
    out[key] = v
  }
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
fs.writeFileSync(path.join(import.meta.dirname, '..', 'src', 'i18n', 'hi.json'), JSON.stringify(sorted, null, 1) + '\n')
console.log('entries', Object.keys(sorted).length)
