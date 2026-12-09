// Model-free retrieval for Saathi: BM25F over the site's own records, fused with structured signals
// by reciprocal rank fusion (RRF). Deterministic TypeScript, runs in the browser; no embedding model,
// no vector store, no network.
//
// Ported ideas (adapted, not copied):
//  - RRF with k=60 and a stable id tie-break: rag-service app/retrieval/__init__.py (_rrf) and
//    local-rag-memory retrieval/pipeline.py (_rrf_fusion).
//  - Hit-rate / MRR scoring: rag-service app/eval.py and local-rag-memory embedding_bench/metrics.py
//    (used in retrieval.test.ts).
import type { CommunityState, Project, Volunteer } from '../community/types'
import { KNOWLEDGE } from './knowledge'
import type { KbChunk } from './knowledge'

// ---------- tokeniser ----------

const QUERY_STOP = new Set(
  (
    'a an the and or for in on at to of with from near me my some any is are am be do does can could would should i we you it this that ' +
    'project projects volunteer volunteers volunteering find show want looking look need needs help helping please get give tell about ' +
    'there here which what where how who when more other another new best good small ' +
    // Hinglish function words
    'mujhe muje mereko mera meri mere hum hame hamein chahiye chahie chaiye hai hain ho hoga hogi tha thi ka ki ke ko se me mein men par pe pr ' +
    'aur ya kya koi kuch wala wale wali vala vale ek is us yeh ye woh wo karna karni karne kare karo kar batao bataiye dikhao dikhaye dhundo dhoondo ' +
    'khojo dikha mil mile milega sakta sakte sakti kaise kahan kahaan kaun liye lie bhi hi to nahi nhi'
  ).split(' '),
)
const DOC_STOP = new Set('a an the and or for in on at to of with is are be it this that'.split(' '))

/** Concept groups: every word of a group (after stemming) also emits the concept token `~name`. */
const SYNONYMS: Record<string, string> = {
  teach:
    'teach teacher tutor tutoring tuition educate education educational padhana padhane padhai padhaai padhao parhana shiksha shikshak shikshan ' +
    'homework lesson coaching mentor पढ़ाना पढ़ाई पढाई शिक्षा शिक्षक',
  green:
    'tree plant plantation sapling saplings paudha paudhe paudhon ped ped-paudhe van greenery green environment environmental eco nature ' +
    'harit paryavaran पेड़ पौधा पौधे पर्यावरण वृक्ष',
  kids: 'kid child children bachche bachcha bacche bachchon bachon bacchon balak balika junior minor बच्चे बच्चा बच्चों',
  food: 'food ration langar meal meals khana bhojan kitchen hunger nutrition aahar भोजन खाना लंगर राशन',
  health:
    'health medical medicine doctor clinic hospital firstaid swasthya sehat dawai dawa nurse ors anaemia anemia blood rakt healthcare ' +
    'स्वास्थ्य सेहत दवाई',
  online: 'online remote virtual ghar zoom internet digital-room घर',
  digital:
    'digital upi phone mobile smartphone cyber computer scam fraud paytm technology tech banking डिजिटल',
  elders: 'elder elderly senior seniors old bujurg buzurg dadi dada grandparent pension vriddh बुजुर्ग वृद्ध',
  women: 'women woman girl girls ladies lady mahila mahilayen aurat aurten ladki ladkiyan sakhi महिला महिलाएं लड़की',
  animal: 'animal animals dog cat stray pashu kutta kutte shelter पशु',
  clean: 'clean cleaning cleanup safai swachh swachhta kachra garbage waste trash litter सफाई स्वच्छ',
  coding: 'code coding coder python scratch programming program software कोडिंग',
  reading: 'read reading story stories storytelling library kitab book books kahani kahaniyan पुस्तकालय किताब कहानी',
  water: 'water pani paani drinking पानी',
  vote: 'vote voter voting election matdan registration मतदान',
  maths: 'math maths mathematics ganit science vigyan board exam exams गणित विज्ञान',
  english: 'english angrezi conversation speaking spoken अंग्रेज़ी',
  sign: 'sign deaf hearing inclusive disability accessible accessibility divyang',
  flood: 'flood baadh disaster relief rahat kit supply supplies depot emergency बाढ़ राहत',
  money: 'donate donation daan chanda',
}

/** Language and place names stay as the user typed them; map a few spelling variants. */
const SPELLING: Record<string, string> = {
  lakhnau: 'lucknow',
  lucknaw: 'lucknow',
  lakhnow: 'lucknow',
  prayag: 'prayagraj',
  allahabad: 'prayagraj',
  banaras: 'varanasi',
  benares: 'varanasi',
  kashi: 'varanasi',
  bangalore: 'bengaluru',
  gurgaon: 'delhi',
  hindhi: 'hindi',
  avadhi: 'awadhi',
  bhojpuri: 'bhojpuri',
  भोजपुरी: 'bhojpuri',
  लखनऊ: 'lucknow',
  हिंदी: 'hindi',
  हिन्दी: 'hindi',
}

/** Light English stemmer: plurals, -ing, -ed. Short words and non-Latin words pass through. */
export function stem(w: string): string {
  if (w.length < 4 || !/^[a-z]+$/.test(w)) return w
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y'
  if (w.endsWith('ing') && w.length > 5) {
    let s = w.slice(0, -3)
    if (/([^aeiou])\1$/.test(s)) s = s.slice(0, -1)
    return s
  }
  if (w.endsWith('ed') && w.length > 4) {
    let s = w.slice(0, -2)
    if (/([^aeiou])\1$/.test(s)) s = s.slice(0, -1)
    return s
  }
  if (/(?:ss|us|is)$/.test(w)) return w
  if (/(?:sses|shes|ches|xes|zes)$/.test(w)) return w.slice(0, -2)
  if (w.endsWith('s')) return w.slice(0, -1)
  return w
}

/** Lower-case, drop apostrophes, join "first aid", split into letter/number runs. */
function rawWords(text: string): string[] {
  const t = text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[’'`]/g, '')
    .replace(/first[\s-]*aid(?:er)?/g, 'firstaid')
    .replace(/clean[\s-]+up/g, 'cleanup')
    .replace(/\bon[\s-]+site\b/g, 'onsite')
    .replace(/\bnss\b/g, 'nss')
  return (t.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map((w) => SPELLING[w] ?? w)
}

/** Query words that are not stop words; a query with some but no index hits must return nothing. */
export const hasQueryWords = (query: string) => rawWords(query).some((w) => !QUERY_STOP.has(w))

/** Plain stems, no stop words or synonyms. */
export function tokenize(text: string): string[] {
  return rawWords(text)
    .filter((w) => !QUERY_STOP.has(w))
    .map(stem)
}

const CONCEPT_OF = new Map<string, string[]>()
for (const [concept, words] of Object.entries(SYNONYMS))
  for (const w of words.split(' ')) {
    const s = stem(w.toLowerCase())
    const list = CONCEPT_OF.get(s) ?? []
    if (!list.includes(`~${concept}`)) list.push(`~${concept}`)
    CONCEPT_OF.set(s, list)
  }
const LEXICON = [...CONCEPT_OF.keys()]

/** Document analysis: stems plus concept tokens (stop words dropped, "volunteer" kept as a doc word). */
export function analyzeDoc(text: string): string[] {
  const out: string[] = []
  for (const w of rawWords(text)) {
    if (DOC_STOP.has(w)) continue
    const s = stem(w)
    out.push(s)
    const c = CONCEPT_OF.get(s)
    if (c) out.push(...c)
  }
  return out
}

export interface QueryTerm {
  term: string
  weight: number
}

/** Bounded Damerau-Levenshtein (adjacent transpositions count 1). Returns max+1 when over the bound. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}

// ---------- BM25F index ----------

export interface Bm25Doc {
  id: string
  fields: Record<string, string>
}
export interface Bm25Options {
  k1?: number
  b?: number
  boosts: Record<string, number>
}
interface Posting {
  doc: number
  ntf: number
}

export class Bm25Index {
  readonly ids: string[]
  private postings = new Map<string, Posting[]>()
  private vocab = new Set<string>()
  private readonly k1: number
  constructor(docs: Bm25Doc[], opts: Bm25Options) {
    this.k1 = opts.k1 ?? 1.2
    const b = opts.b ?? 0.6
    this.ids = docs.map((d) => d.id)
    const fieldNames = Object.keys(opts.boosts)
    const counts = docs.map((d) =>
      fieldNames.map((f) => {
        const tf = new Map<string, number>()
        const toks = analyzeDoc(d.fields[f] ?? '')
        for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1)
        return { tf, len: toks.length }
      }),
    )
    const avg = fieldNames.map((_, i) => counts.reduce((n, c) => n + c[i].len, 0) / (docs.length || 1) || 1)
    docs.forEach((_, di) => {
      const merged = new Map<string, number>()
      fieldNames.forEach((f, fi) => {
        const { tf, len } = counts[di][fi]
        const norm = 1 - b + (b * len) / avg[fi]
        for (const [t, n] of tf) merged.set(t, (merged.get(t) ?? 0) + (opts.boosts[f] * n) / norm)
      })
      for (const [t, ntf] of merged) {
        const list = this.postings.get(t) ?? []
        list.push({ doc: di, ntf })
        this.postings.set(t, list)
        if (!t.startsWith('~')) this.vocab.add(t)
      }
    })
  }

  /** Turns a query into weighted index terms: stems, concept tokens, spelling repairs, prefixes. */
  queryTerms(query: string): QueryTerm[] {
    const terms = new Map<string, number>()
    const add = (term: string, weight: number) => terms.set(term, Math.max(terms.get(term) ?? 0, weight))
    for (const w of rawWords(query)) {
      if (QUERY_STOP.has(w)) continue
      let s = stem(w)
      let weight = 1
      const known = this.postings.has(s) || CONCEPT_OF.has(s)
      if (!known && s.length >= 4 && /^\p{L}+$/u.test(s)) {
        const fixed = this.nearest(s)
        if (fixed) {
          s = fixed
          weight = 0.8
        }
      }
      if (this.postings.has(s)) add(s, weight)
      for (const c of CONCEPT_OF.get(s) ?? []) add(c, 0.6)
    }
    return [...terms].map(([term, weight]) => ({ term, weight }))
  }

  /** Nearest known word: a vocabulary or synonym word within a small edit distance, else a prefix match. */
  private nearest(s: string): string | undefined {
    const max = s.length >= 8 ? 2 : 1
    let best: { w: string; d: number; df: number } | undefined
    for (const w of [...this.vocab, ...LEXICON]) {
      if (w.length < 4) continue
      const d = editDistance(s, w, max)
      if (d > max) continue
      const df = this.postings.get(w)?.length ?? 0
      if (!best || d < best.d || (d === best.d && df > best.df)) best = { w, d, df }
    }
    if (best) return best.w
    if (s.length >= 5)
      for (const w of this.vocab) if (w.startsWith(s) || (w.length >= 5 && s.startsWith(w))) return w
    return undefined
  }

  /** BM25 scores for docs matching the query terms; only docs passing `allow` are scored. */
  score(query: string, allow?: (i: number) => boolean): Map<number, number> {
    const out = new Map<number, number>()
    const n = this.ids.length
    for (const { term, weight } of this.queryTerms(query)) {
      const list = this.postings.get(term)
      if (!list) continue
      const idf = Math.log(1 + (n - list.length + 0.5) / (list.length + 0.5))
      for (const { doc, ntf } of list) {
        if (allow && !allow(doc)) continue
        out.set(doc, (out.get(doc) ?? 0) + weight * idf * (ntf / (this.k1 + ntf)))
      }
    }
    return out
  }
}

// ---------- fusion ----------

/** Reciprocal rank fusion of ranked id lists. Ties break by id so results are stable. */
export function rrf(lists: { ids: string[]; weight?: number }[], k = 60): { id: string; score: number }[] {
  const fused = new Map<string, number>()
  for (const { ids, weight = 1 } of lists)
    ids.forEach((id, rank) => fused.set(id, (fused.get(id) ?? 0) + weight / (k + rank + 1)))
  return [...fused]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
}

/** Ids of `ranked` that pass `keep`, in ranked order. */
const pickIds = (ranked: string[], keep: (id: string) => boolean) => ranked.filter(keep)

// ---------- projects ----------

export interface ProjectFilters {
  district?: string
  cause?: string
  mode?: string
  skill?: string
  /** 'any' includes every non-draft status. */
  status?: string
  dateFrom?: string
  dateTo?: string
}
const PROJECT_BOOSTS = { title: 4, role: 2.5, cause: 2.5, place: 2, org: 1.5, flags: 1, description: 0.7 }
const ISO = /\b(\d{4}-\d{2}-\d{2})\b/g

interface ProjectIndex {
  orgs: unknown
  index: Bm25Index
  byId: Map<string, Project>
  districts: Set<string>
}
const projectCache = new WeakMap<Project[], ProjectIndex>()

function projectIndex(state: Pick<CommunityState, 'projects' | 'organisations'>): ProjectIndex {
  const hit = projectCache.get(state.projects)
  if (hit && hit.orgs === state.organisations) return hit
  const org = new Map(state.organisations.map((o) => [o.id, o.name]))
  const docs = state.projects.map((p) => ({
    id: p.id,
    fields: {
      title: p.title,
      role: p.roles.map((r) => `${r.name} ${r.skills.join(' ')} ${r.languages.join(' ')}`).join(' '),
      cause: p.cause,
      place: `${p.district} ${p.locality} ${p.mode === 'online' ? 'online remote from home' : 'on-site in person'}`,
      org: org.get(p.organisationId) ?? '',
      flags: `${p.roles.some((r) => r.womenOnly) ? 'women only' : ''} ${p.youthSafe ? 'youth safe students teen' : ''} ${p.status}`,
      description: p.description,
    },
  }))
  const made = {
    orgs: state.organisations,
    index: new Bm25Index(docs, { k1: 1.2, b: 0.6, boosts: PROJECT_BOOSTS }),
    byId: new Map(state.projects.map((p) => [p.id, p])),
    districts: new Set(state.projects.map((p) => p.district.toLowerCase())),
  }
  projectCache.set(state.projects, made)
  return made
}

/** Districts named in a query (whole word, spelling variants resolved). */
function districtsIn(query: string, known: Set<string>): Set<string> {
  const found = new Set<string>()
  const words = rawWords(query)
  for (const d of known) if (words.includes(d) || (d.includes(' ') && query.toLowerCase().includes(d))) found.add(d)
  return found
}

export interface Ranked<T> {
  item: T
  score: number
}

const PROJECT_RRF_K = 20

/**
 * Ranks projects for a query. Exact filters prefilter the pool; BM25F over title, roles, cause,
 * place, organisation and description is fused (RRF) with structured signals: district named in the
 * query, a shift inside the date window, and recruiting status. Empty query returns the pool in
 * signal order.
 */
function searchStrict(
  state: Pick<CommunityState, 'projects' | 'organisations'>,
  query: string,
  filters: ProjectFilters,
): Ranked<Project>[] {
  const ix = projectIndex(state)
  const status = filters.status || 'recruiting'
  const named = districtsIn(query, ix.districts)
  const qDates = [...query.matchAll(ISO)].map((m) => m[1])
  const from = filters.dateFrom ?? qDates.sort()[0]
  const to = filters.dateTo ?? (qDates.length ? qDates.sort()[qDates.length - 1] : undefined)
  const allow = (i: number) => {
    const p = state.projects[i]
    return (
      p.status !== 'draft' &&
      (status === 'any' || p.status === status) &&
      (!filters.district || p.district.toLowerCase() === filters.district.toLowerCase()) &&
      (!filters.cause || p.cause === filters.cause) &&
      (!filters.mode || p.mode === filters.mode) &&
      (!filters.skill || p.roles.some((r) => r.skills.includes(filters.skill!)))
    )
  }
  const pool = state.projects.filter((_, i) => allow(i))
  const hasText = hasQueryWords(query)
  const bm = ix.index.score(query, allow)
  const lexical = [...bm]
    .sort((a, b) => b[1] - a[1] || (state.projects[a[0]].id < state.projects[b[0]].id ? -1 : 1))
    .map(([i]) => state.projects[i].id)
  // Without any usable query word, every pool member is a candidate; otherwise only lexical hits.
  const base = hasText ? lexical : pool.map((p) => p.id)
  const lists: { ids: string[]; weight?: number }[] = [{ ids: base, weight: 1 }]
  if (named.size) lists.push({ ids: pickIds(base, (id) => named.has(ix.byId.get(id)!.district.toLowerCase())), weight: 0.5 })
  if (from || to)
    lists.push({
      ids: pickIds(base, (id) =>
        ix.byId.get(id)!.shifts.some((s) => (!from || s.date >= from) && (!to || s.date <= to)),
      ),
      weight: 0.4,
    })
  if (status === 'any') lists.push({ ids: pickIds(base, (id) => ix.byId.get(id)!.status === 'recruiting'), weight: 0.08 })
  // A query naming a district and nothing else lexical still finds that district's projects.
  return rrf(lists, PROJECT_RRF_K).map(({ id, score }) => ({ item: ix.byId.get(id)!, score }))
}

/** Filters dropped, in this order, when the exact set matches nothing. Status is never dropped. */
const RELAX_ORDER = ['skill', 'cause', 'mode', 'dateFrom', 'dateTo', 'district'] as const

export function searchProjects(
  state: Pick<CommunityState, 'projects' | 'organisations'>,
  query: string,
  filters: ProjectFilters = {},
): Ranked<Project>[] {
  return searchProjectsRelaxed(state, query, filters).results
}

/**
 * Like searchProjects, but when the exact filters give nothing it drops them one at a time (skill,
 * cause, mode, dates, district) and lets BM25 on the query carry the ranking. `relaxed` names the
 * filters that were dropped so the caller can say so.
 */
export function searchProjectsRelaxed(
  state: Pick<CommunityState, 'projects' | 'organisations'>,
  query: string,
  filters: ProjectFilters = {},
): { results: Ranked<Project>[]; relaxed: string[] } {
  let f = { ...filters }
  const relaxed: string[] = []
  let results = searchStrict(state, query, f)
  for (const key of RELAX_ORDER) {
    if (results.length) break
    if (!f[key]) continue
    f = { ...f, [key]: undefined }
    relaxed.push(key)
    results = searchStrict(state, query, f)
  }
  return { results, relaxed: results.length ? relaxed : [] }
}

// ---------- volunteers (never contact fields) ----------

export interface VolunteerFilters {
  district?: string
  skill?: string
  language?: string
}
const VOLUNTEER_BOOSTS = { skills: 3, causes: 3, place: 2, languages: 2, name: 2, headline: 1 }
interface VolunteerIndex {
  index: Bm25Index
  byId: Map<string, Volunteer>
}
const volunteerCache = new WeakMap<Volunteer[], VolunteerIndex>()

function volunteerIndex(volunteers: Volunteer[]): VolunteerIndex {
  const hit = volunteerCache.get(volunteers)
  if (hit) return hit
  const docs = volunteers.map((v) => ({
    id: v.id,
    fields: {
      skills: v.skills.join(' '),
      causes: v.causes.join(' '),
      place: `${v.district} ${v.locality}`,
      languages: v.languages.join(' '),
      name: v.name,
      headline: v.headline ?? '',
    },
  }))
  const made = {
    index: new Bm25Index(docs, { k1: 1.2, b: 0.5, boosts: VOLUNTEER_BOOSTS }),
    byId: new Map(volunteers.map((v) => [v.id, v])),
  }
  volunteerCache.set(volunteers, made)
  return made
}

export function searchVolunteers(
  volunteers: Volunteer[],
  query: string,
  filters: VolunteerFilters = {},
): Ranked<Volunteer>[] {
  const ix = volunteerIndex(volunteers)
  const allow = (i: number) => {
    const v = volunteers[i]
    return (
      v.profileLive !== false &&
      (!filters.district || v.district.toLowerCase() === filters.district.toLowerCase()) &&
      (!filters.skill || v.skills.includes(filters.skill)) &&
      (!filters.language || v.languages.includes(filters.language))
    )
  }
  const pool = volunteers.filter((_, i) => allow(i))
  const hasText = hasQueryWords(query)
  const bm = ix.index.score(query, allow)
  const byHours = (a: Volunteer, b: Volunteer) => b.confirmedHours - a.confirmedHours || (a.id < b.id ? -1 : 1)
  const lexical = [...bm]
    .map(([i, s]) => ({ v: volunteers[i], s }))
    .sort((a, b) => b.s - a.s || byHours(a.v, b.v))
    .map((x) => x.v.id)
  const base = hasText ? lexical : [...pool].sort(byHours).map((v) => v.id)
  const named = districtsIn(query, new Set(volunteers.map((v) => v.district.toLowerCase())))
  const lists: { ids: string[]; weight?: number }[] = [{ ids: base, weight: 1 }]
  if (named.size) lists.push({ ids: pickIds(base, (id) => named.has(ix.byId.get(id)!.district.toLowerCase())), weight: 0.5 })
  return rrf(lists, PROJECT_RRF_K).map(({ id, score }) => ({ item: ix.byId.get(id)!, score }))
}

// ---------- knowledge base ----------

let kbIndex: Bm25Index | undefined
export function searchKnowledge(query: string, limit = 3, chunks: KbChunk[] = KNOWLEDGE): Ranked<KbChunk>[] {
  const custom = chunks !== KNOWLEDGE
  const ix = custom
    ? new Bm25Index(chunks.map((c) => ({ id: c.id, fields: { title: c.title, text: c.text } })), { boosts: { title: 3, text: 1 } })
    : (kbIndex ??= new Bm25Index(
        KNOWLEDGE.map((c) => ({ id: c.id, fields: { title: c.title, text: c.text } })),
        { k1: 1.2, b: 0.75, boosts: { title: 3, text: 1 } },
      ))
  return [...ix.score(query)]
    .sort((a, b) => b[1] - a[1] || (chunks[a[0]].id < chunks[b[0]].id ? -1 : 1))
    .slice(0, limit)
    .map(([i, score]) => ({ item: chunks[i], score }))
}
