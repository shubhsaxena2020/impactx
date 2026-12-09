// Reports how many extracted UI strings the Hindi dictionary covers. Run extract-strings.mjs first.
// Usage: node scripts/i18n-coverage.mjs [-v]   (-v lists the uncovered strings)
import fs from 'node:fs'
import path from 'node:path'
import { makeTranslate } from '../src/i18n/translator.ts'
const here = import.meta.dirname
const dict = JSON.parse(fs.readFileSync(path.join(here, '..', 'src', 'i18n', 'hi.json'), 'utf8'))
const list = JSON.parse(fs.readFileSync(path.join(here, 'i18n-extracted.json'), 'utf8'))
const tr = makeTranslate(dict)
// Proper nouns left in English on purpose: UP districts and a few brand/tech tokens.
const UP =
  /^(Agra|Aligarh|Ambedkar Nagar|Amethi|Amroha|Auraiya|Ayodhya|Azamgarh|Baghpat|Bahraich|Ballia|Balrampur|Banda|Barabanki|Bareilly|Basti|Bhadohi|Bijnor|Budaun|Bulandshahr|Chandauli|Chitrakoot|Deoria|Etah|Etawah|Farrukhabad|Fatehpur|Firozabad|Ghaziabad|Ghazipur|Gonda|Gorakhpur|Hamirpur|Hapur|Hardoi|Hathras|Jalaun|Jaunpur|Jhansi|Kannauj|Kanpur Dehat|Kanpur|Kasganj|Kaushambi|Kushinagar|Lakhimpur Kheri|Lalitpur|Lucknow|Maharajganj|Mahoba|Mainpuri|Mathura|Mau|Meerut|Mirzapur|Moradabad|Muzaffarnagar|Noida|Pilibhit|Pratapgarh|Prayagraj|Raebareli|Rampur|Saharanpur|Sambhal|Sant Kabir Nagar|Shahjahanpur|Shamli|Shravasti|Siddharthnagar|Sitapur|Sonbhadra|Sultanpur|Unnao|Varanasi|Patna|Delhi|Bengaluru)$/
const TECH =
  /^(React|POST|Setu|Seva|Confetti|AnimatedList|use client|en-IN|en-US|Footer|application\/json|image\/jpeg|\/api\/agent|SS-.*|org-\{0\}|.*px.*|.*translate3d.*|blur.*|top top.*|bottom bottom|.*\{\d\}-.*|.*-\{\d\}.*|\{\d\}\{\d\}:.*|.*_\{\d\}|.*\[&_svg.*|h-\d.*|size-\d.*|Confetti.*error:.*|.*rounded-md.*|.*\(\?:.*|[\w-]+(?:\/[\w:*-]+)+|\{0\}saathi:.*|Meera K\.|SV|NGO|example\.org|s are)$/
const seedFile = /^community\/seed(Data)?\.ts$/
let total = 0
let covered = 0
const missing = []
const skipped = { seed: 0, proper: 0 }
for (const { k, f } of list) {
  const files = f.split(',')
  if (files.length === 1 && seedFile.test(files[0])) {
    skipped.seed++
    continue
  }
  if (UP.test(k) || TECH.test(k)) {
    skipped.proper++
    continue
  }
  total++
  if (tr(k) !== k) covered++
  else missing.push(`${k}   [${f}]`)
}
console.log(
  `extracted=${list.length} counted=${total} covered=${covered} (${((covered / total) * 100).toFixed(1)}%) seed-only skipped=${skipped.seed} proper/tech skipped=${skipped.proper}`,
)
if (process.argv[2] === '-v') console.log(missing.join('\n'))
