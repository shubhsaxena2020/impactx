import { describe, expect, it } from 'vitest'
import { matchGuides, makeGroups } from './engine'
import { seedDatabase } from './seed'

describe('explained deterministic matching', () => {
  it('scores an exact fit at 100 and returns reproducible ranked results', () => {
    const db = seedDatabase()
    const guide = db.guides[0]
    const intake = {
      goal: guide.subjects[0],
      level: guide.levels[0],
      language: guide.languages[0],
      budget: guide.rate,
      availability: guide.availability,
      mode: 'online' as const,
      city: guide.city,
      why: 'Build a portfolio',
    }
    const result = matchGuides(intake, db.guides)
    expect(result).toEqual(matchGuides(intake, db.guides))
    const exact = result.find((m) => m.guide.id === guide.id)!
    expect(exact.score).toBe(100)
    expect(Object.values(exact.breakdown).reduce((a, b) => a + b, 0)).toBe(exact.score)
    expect(exact.reason.length).toBeGreaterThan(20)
    expect(result.every((m) => m.score >= 0 && m.score <= 100)).toBe(true)
  })
  it('excludes paused and unverified guides and enforces in-person city', () => {
    const db = seedDatabase()
    const intake = { ...db.intake!, mode: 'in-person' as const, city: 'Kanpur' }
    expect(
      matchGuides(intake, db.guides).every(
        (m) => m.guide.city === 'Kanpur' && m.guide.published && m.guide.verified,
      ),
    ).toBe(true)
  })
})
describe('balanced groups', () => {
  it('places every member exactly once, balances sizes and levels, and explains assignments', () => {
    const db = seedDatabase()
    const org = db.organizations[0]
    const groups = makeGroups(org.members, 6, db.guides.slice(0, 6), org.goal)
    expect(groups).toEqual(makeGroups(org.members, 6, db.guides.slice(0, 6), org.goal))
    expect(groups).toHaveLength(6)
    const ids = groups.flatMap((g) => g.memberIds)
    expect(new Set(ids).size).toBe(30)
    expect(ids).toHaveLength(30)
    expect(
      groups.every((g) => g.memberIds.length === 5 && g.explanation.length > 30 && g.guideId),
    ).toBe(true)
    expect(
      groups.every(
        (g) =>
          new Set(g.memberIds.map((id) => org.members.find((m) => m.id === id)!.level)).size >= 2,
      ),
    ).toBe(true)
  })
  it('rejects empty inputs and invalid counts', () => {
    expect(() => makeGroups([], 2, [], 'Python')).toThrow()
  })
})
