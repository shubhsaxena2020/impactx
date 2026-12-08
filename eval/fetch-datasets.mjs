// Downloads the public datasets over HTTPS and writes small deterministic samples to eval/data.
// Raw downloads go to eval/raw (git-ignored). Usage: node eval/fetch-datasets.mjs
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
mkdirSync(here + 'raw', { recursive: true })
mkdirSync(here + 'data', { recursive: true })
const src = {
  htop: 'https://raw.githubusercontent.com/google-research-datasets/Hinglish-TOP-Dataset/main/Dataset/Human%20Annotated%20Data/test.tsv',
  clariq: 'https://raw.githubusercontent.com/aliannejadi/ClariQ/master/data/train.tsv',
  nyc: 'https://data.cityofnewyork.us/resource/bquu-z2ht.json?$limit=400',
}
async function get(name, ext) {
  const file = `${here}raw/${name}.${ext}`
  if (!existsSync(file)) {
    const r = await fetch(src[name])
    if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`)
    writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  }
  return readFileSync(file, 'utf8')
}
const rows = (tsv) =>
  tsv
    .split('\n')
    .slice(1)
    .filter(Boolean)
    .map((l) => l.split('\t'))
// Hinglish-TOP: code-mixed requests from other domains (timers, weather...). Used as off-domain input.
const htop = rows(await get('htop', 'tsv'))
  .map((r) => ({ en: r[0], cs: r[1], domain: r[4] }))
  .filter((r) => r.cs && r.cs.length > 18 && r.cs.length < 90 && /[a-z]/.test(r.cs))
const pick = (arr, n) => arr.filter((_, i) => i % Math.floor(arr.length / n) === 0).slice(0, n)
writeFileSync(here + 'data/hinglish-top-sample.json', JSON.stringify(pick(htop, 16), null, 1))
// ClariQ: initial requests judged most ambiguous (clarification_need = 4) plus the human clarifying question.
const clariq = rows(await get('clariq', 'tsv')).filter(
  (r) => r[3] === '4' && r[1] && r[7] && r[1].length < 80,
)
const seen = new Set()
const uniq = clariq.filter((r) => (seen.has(r[1]) ? false : seen.add(r[1])))
writeFileSync(
  here + 'data/clariq-sample.json',
  JSON.stringify(
    pick(uniq, 14).map((r) => ({ request: r[1], question: r[7] })),
    null,
    1,
  ),
)
// NYC Open Data volunteer opportunities: realistic short project descriptions.
const nyc = JSON.parse(await get('nyc', 'json'))
const nycRows = nyc
  .filter(
    (r) =>
      r.summary &&
      r.summary.length > 35 &&
      r.summary.length < 170 &&
      Number(r.vol_requests) > 0 &&
      Number(r.vol_requests) <= 30,
  )
  .filter((r, i, a) => a.findIndex((x) => x.summary === r.summary) === i)
  .map((r) => ({
    title: r.title,
    summary: r.summary,
    count: Number(r.vol_requests),
    category: r.category_desc ?? '',
  }))
writeFileSync(here + 'data/nyc-volunteer-sample.json', JSON.stringify(pick(nycRows, 30), null, 1))
console.log('samples written')
