import { describe, expect, it } from 'vitest'
import { freshState } from '../community/seed'
import { collectEvidence, harnessProblems } from './grounding'
import { KNOWLEDGE } from './knowledge'
import {
  Bm25Index,
  editDistance,
  hasQueryWords,
  rrf,
  searchKnowledge,
  searchProjects,
  searchProjectsRelaxed,
  searchVolunteers,
  stem,
  tokenize,
} from './retrieval'
import { rankProjects, runTool } from './tools'

const state = freshState()

// Labelled queries over the seed projects: [query, acceptable project ids]. Mix of plain English,
// Hindi written in Latin letters, and misspellings.
const PROJECT_QUERIES: [string, string[]][] = [
  ['teach kids to read in Bahraich', ['project-1']],
  ['bachche ko padhana hai Bahraich', ['project-1']],
  ['tree plantation Agra', ['project-10']],
  ['ped lagana Agra', ['project-10']],
  ['pluntation of saplings', ['project-10']],
  ['plant paudha', ['project-10']],
  ['clean the ghat in Varanasi', ['project-4']],
  ['river cleanup Delhi', ['project-24']],
  ['kachra safai', ['project-4', 'project-24']],
  ['first aid volunteer Kanpur heat stall', ['project-8']],
  ['heatwave ORS water stall', ['project-8']],
  ['blood donation Lucknow', ['project-15']],
  ['cyber fraud elderly', ['project-3']],
  ['women self help group UPI payments', ['project-2']],
  ['python coding for children Noida', ['project-18']],
  ['coding mentor online', ['project-26']],
  ['online homework help', ['project-25']],
  ['maths tutor class 10 online', ['project-13']],
  ['sign language', ['project-22']],
  ['animal shelter dogs', ['project-23']],
  ['flood relief packing kits', ['project-6']],
  ['baadh rahat Bahraich depot', ['project-7']],
  ['voter registration Jhansi', ['project-16']],
  ['pension help desk Aligarh', ['project-20']],
  ['drinking water awareness Banda', ['project-21']],
  ['women only menstrual health Bareilly', ['project-19']],
  ['storytelling in Bhojpuri', ['project-28']],
  ['english speaking practice for girls', ['project-14']],
  ['library volunteer village school', ['project-17']],
  ['accessible park disability audit', ['project-29']],
  ['stubble smoke poster design', ['project-12']],
  ['volenteer helth camp Shravasti', ['project-9']],
  ['luckhnow digital literacy desk women', ['project-27']],
  ['lost and found Magh Mela', ['project-5']],
  ['repair school bags Prayagraj', ['project-30']],
  ['nutrition anaemia', ['project-9']],
  ['clean air schools Meerut', ['project-11']],
  ['mujhe Lucknow mein bujurg logon ki madad karni hai', ['project-3']],
  ['mahila digital help Lucknow', ['project-27']],
  ['teching childrens in Hardoi', ['project-17']],
  // Added for the 100-project seed: harder, near-duplicate topics.
  ['maths tutor Gorakhpur', ['project-31']],
  ['story hour library Sitapur', ['project-32']],
  ['spoken English first generation students', ['project-33']],
  ['kitchen science experiments online', ['project-34']],
  ['scholarship form help class 12', ['project-35']],
  ['drawing craft workshop Gonda', ['project-36']],
  ['revision tutor board exam Urdu', ['project-37']],
  ['folk tales recording Braj', ['project-38']],
  ['picture cards reading Ghaziabad', ['project-39']],
  ['labour colony homework', ['project-40']],
  ['UPI safety shopkeepers', ['project-41']],
  ['smartphone for grandparents', ['project-42']],
  ['Aadhaar DigiLocker camp Unnao', ['project-43']],
  ['job portal profile youth', ['project-44']],
  ['fake messages scam classroom Jhansi', ['project-45']],
  ['typing email lessons', ['project-46']],
  ['eye check camp Mathura', ['project-49']],
  ['dengue door to door Kanpur', ['project-51']],
  ['yoga', ['project-52']],
  ['tele-health appointment booking', ['project-54']],
  ['listening circle mental wellbeing students', ['project-55']],
  ['vaccination queue Shravasti', ['project-56']],
  ['pond clean-up Mirzapur', ['project-57']],
  ['composting kitchen waste', ['project-58']],
  ['tree census Aligarh', ['project-59']],
  ['plastic free market cloth bag', ['project-60']],
  ['rainwater harvesting school model', ['project-61']],
  ['seed balls', ['project-62']],
  ['rooftop kitchen garden Deoria', ['project-64']],
  ['blankets cold wave', ['project-67']],
  ['fire safety market', ['project-70']],
  ['anganwadi activty day', ['project-72']],
  ['legal rights women desk Firozabad', ['project-77']],
  ['old age home tea and chat Hardoi', ['project-79']],
  ['medicine reminder charts seniors', ['project-81']],
  ['phone call friends seniors living alone', ['project-85']],
  ['puppy adopshun', ['project-90']],
  ['gaushala cattle fodder Kanpur', ['project-88']],
  ['streetlight footpath mapping', ['project-94']],
  ['right to information workshop', ['project-100']],
  ['bachon ko ghar se padhai online', ['project-25', 'project-37', 'project-13']],
  ['bujurg ke liye phone sikhana Hardoi', ['project-42']],
  ['paudha lagao', ['project-10', 'project-59', 'project-62']],
  ['mahila swasthya Bareilly', ['project-19']],
  ['baadh se bachao rahat samagri', ['project-6', 'project-7', 'project-66', 'project-65']],
]
const KB_QUERIES: [string, string[]][] = [
  ['how do I apply for a shift', ['kb:apply']],
  ['who confirms my application', ['kb:confirm']],
  ['what happens when I check in', ['kb:checkin']],
  ['how do I get a certificate for my hours', ['kb:certificate']],
  ['verify certificate QR code', ['kb:verify']],
  ['what is the minimum age to volunteer', ['kb:age']],
  ['do I need parent permission under 18', ['kb:youth']],
  ['main 17 saal ka hu guardian consent chahiye', ['kb:youth']],
  ['what is a women only role', ['kb:womenonly']],
  ['is my phone number or aadhaar shared', ['kb:privacy']],
  ['what can Saathi do', ['kb:saathi']],
  ['what if Saathi is offline', ['kb:offline']],
  ['how is the match score calculated', ['kb:match']],
  ['what does staffed status mean', ['kb:status']],
  ['how to publish a new project', ['kb:publish']],
  ['can I volunteer from home', ['kb:online']],
  ['does the data stay on my device', ['kb:demo']],
]

function metrics(rankOf: (q: string) => string[], set: [string, string[]][]) {
  let hits = 0
  let rr = 0
  const misses: string[] = []
  for (const [q, want] of set) {
    const ids = rankOf(q)
    const rank = ids.findIndex((id) => want.includes(id)) + 1
    if (rank && rank <= 3) hits++
    else misses.push(`${q} -> ${ids.slice(0, 3).join(',')}`)
    if (rank) rr += 1 / rank
  }
  return { recall3: hits / set.length, mrr: rr / set.length, misses }
}

describe('retrieval eval', () => {
  const legacy = metrics((q) => rankProjects(state.projects, state, q).map((x) => x.p.id), PROJECT_QUERIES)
  const bm25 = metrics(
    (q) => searchProjects(state, q, { status: 'any' }).map((x) => x.item.id),
    PROJECT_QUERIES,
  )
  const kb = metrics((q) => searchKnowledge(q, 3).map((x) => x.item.id), KB_QUERIES)

  it('reports recall@3 and MRR, and beats the old ranker', () => {
    const f = (n: number) => n.toFixed(3)
    console.log(
      `projects (${PROJECT_QUERIES.length} queries)  old rankProjects: recall@3 ${f(legacy.recall3)} MRR ${f(legacy.mrr)}\n` +
        `projects (${PROJECT_QUERIES.length} queries)  BM25F+RRF:      recall@3 ${f(bm25.recall3)} MRR ${f(bm25.mrr)}\n` +
        `knowledge (${KB_QUERIES.length} queries)  BM25F:          recall@3 ${f(kb.recall3)} MRR ${f(kb.mrr)}\n` +
        `project misses: ${bm25.misses.join(' | ') || 'none'}\nkb misses: ${kb.misses.join(' | ') || 'none'}`,
    )
    expect(PROJECT_QUERIES.length).toBeGreaterThanOrEqual(20)
    expect(bm25.recall3).toBeGreaterThanOrEqual(0.9)
    expect(bm25.mrr).toBeGreaterThan(legacy.mrr)
    expect(bm25.recall3).toBeGreaterThan(legacy.recall3)
    expect(kb.recall3).toBeGreaterThanOrEqual(0.9)
  })
})

describe('tokeniser', () => {
  it('lower-cases, drops stop words and applies light stemming', () => {
    expect(tokenize('Teaching the Kids, in LUCKNOW!')).toEqual(['teach', 'kid', 'lucknow'])
    expect(tokenize("women’s groups")).toEqual(['women', 'group'])
    expect(stem('stalls')).toBe('stall')
    expect(stem('volunteering')).toBe('volunteer')
    expect(stem('classes')).toBe('class')
    expect(stem('planning')).toBe('plan')
    expect(stem('is')).toBe('is')
  })
  it('keeps Devanagari words and drops Hinglish function words', () => {
    expect(tokenize('मुझे पेड़ लगाना है')).toContain('पेड़')
    expect(hasQueryWords('mujhe chahiye')).toBe(false)
    expect(hasQueryWords('mujhe tree chahiye')).toBe(true)
  })
  it('expands synonyms and repairs spelling at query time', () => {
    const ix = new Bm25Index(
      [
        { id: 'a', fields: { t: 'Plantation drive' } },
        { id: 'b', fields: { t: 'Reading camp' } },
      ],
      { boosts: { t: 1 } },
    )
    const score = (q: string) => [...ix.score(q)].sort((x, y) => y[1] - x[1])[0]?.[0]
    expect(score('ped lagana')).toBe(0)
    expect(score('plantaton')).toBe(0)
    expect(score('kitab')).toBe(1)
    expect(editDistance('helth', 'health')).toBe(1)
    expect(editDistance('teh', 'the')).toBe(1)
    expect(editDistance('abcdef', 'abc', 2)).toBe(3)
    expect(editDistance('abcdef', 'uvwxyz', 2)).toBeGreaterThan(2)
  })
})

describe('rrf', () => {
  it('rewards items ranked well in several lists and breaks ties by id', () => {
    const out = rrf([{ ids: ['a', 'b', 'c'] }, { ids: ['b', 'c', 'd'] }])
    expect(out.map((x) => x.id)).toEqual(['b', 'c', 'a', 'd'])
    expect(out[0].score).toBeCloseTo(1 / 62 + 1 / 61, 10)
    expect(rrf([{ ids: ['z'] }, { ids: ['y'] }]).map((x) => x.id)).toEqual(['y', 'z'])
  })
  it('applies list weights', () => {
    const out = rrf([{ ids: ['a'], weight: 1 }, { ids: ['b'], weight: 3 }], 10)
    expect(out[0].id).toBe('b')
  })
})

describe('structured signals and filters', () => {
  it('prefilters by exact filters before ranking', () => {
    const r = searchProjects(state, 'clean', { district: 'Delhi', status: 'any' })
    expect(r.map((x) => x.item.id)).toEqual(['project-24'])
    expect(searchProjects(state, 'camp', { status: 'completed' })).toEqual([])
    expect(searchProjects(state, '', { mode: 'online' }).every((x) => x.item.mode === 'online')).toBe(true)
  })
  it('prefers the district named in the query and the date window', () => {
    const first = searchProjects(state, 'digital literacy Lucknow')[0].item
    expect(first.district).toBe('Lucknow')
    const dated = searchProjects(state, 'awareness', { dateFrom: '2026-12-27' })
    expect(dated[0].item.shifts.some((s) => s.date >= '2026-12-27')).toBe(true)
  })
  it('returns nothing for a query with words that match nothing', () => {
    expect(searchProjects(state, 'spaceship')).toEqual([])
  })
  it('is memoised per projects array', () => {
    const a = searchProjects(state, 'tree')
    const b = searchProjects(state, 'tree')
    expect(a.map((x) => x.item.id)).toEqual(b.map((x) => x.item.id))
  })
  it('never indexes or returns contact fields of volunteers', () => {
    const vs = structuredClone(state.volunteers)
    vs[0] = { ...vs[0], phone: '9876543210', email: 'secret.person@example.org' }
    expect(searchVolunteers(vs, '9876543210')).toEqual([])
    expect(searchVolunteers(vs, 'secret.person@example.org')).toEqual([])
    expect(searchVolunteers(vs, 'Lucknow', { skill: 'Teaching' })[0]?.item.district).toBe('Lucknow')
  })
})

describe('relaxed filters', () => {
  it('drops a skill filter that matches nothing instead of returning an empty list', () => {
    const strict = searchProjects(state, 'teaching Lucknow', { skill: 'Animal care', district: 'Lucknow' })
    expect(strict.length).toBeGreaterThan(0)
    const r = searchProjectsRelaxed(state, 'teaching Lucknow', { skill: 'Animal care', district: 'Lucknow' })
    expect(r.relaxed).toEqual(['skill'])
  })
  it('reports nothing relaxed when the exact filters match', () => {
    const r = searchProjectsRelaxed(state, 'teaching', { district: 'Lucknow' })
    expect(r.relaxed).toEqual([])
    expect(r.results.length).toBeGreaterThan(0)
  })
  it('tool result says which filters were ignored', () => {
    const ctx = { role: 'volunteer' as const, state, update: () => {}, navigate: () => {} }
    const r = runTool('search_projects', { query: 'teaching Lucknow', skill: 'Animal care', district: 'Lucknow' }, ctx) as {
      relaxed?: string[]
      results: unknown[]
    }
    expect(r.relaxed).toEqual(['skill'])
    expect(r.results.length).toBeGreaterThan(0)
  })
})

describe('tools', () => {
  const ctx = { role: 'volunteer' as const, state, update: () => {}, navigate: () => {} }
  it('search_projects keeps its output shape', () => {
    const r = runTool('search_projects', { query: 'tree Agra' }, ctx) as {
      total: number
      results: { id: string; title: string; roles: unknown[] }[]
    }
    expect(r.results[0].id).toBe('project-10')
    expect(r.total).toBeGreaterThan(0)
    expect(Object.keys(r.results[0])).toEqual(
      ['id', 'title', 'organisation', 'cause', 'district', 'locality', 'mode', 'status', 'dates', 'roles'],
    )
  })
  it('search_help returns kb chunks that count as grounding evidence', () => {
    const r = runTool('search_help', { query: 'how do certificates work' }, ctx) as {
      results: { id: string; title: string; text: string }[]
    }
    expect(r.results.map((x) => x.id)).toContain('kb:certificate')
    const ev = collectEvidence([JSON.stringify(r)], 'how do certificates work')
    expect(harnessProblems('Certificates list your hours (kb:certificate).', ev, state, [])).toEqual([])
    expect(harnessProblems('See kb:nonexistent.', ev, state, [])).toHaveLength(1)
  })
  it('every knowledge chunk has a unique kb: id', () => {
    const ids = KNOWLEDGE.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => id.startsWith('kb:'))).toBe(true)
    expect(KNOWLEDGE.length).toBeGreaterThanOrEqual(15)
    expect(KNOWLEDGE.length).toBeLessThanOrEqual(30)
  })
})
