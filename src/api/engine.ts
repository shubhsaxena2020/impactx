import type { Guide, Intake, Match, Member, Group } from './types'
const normalized = (s: string) => s.trim().toLowerCase()
export function matchGuides(intake: Intake, guides: Guide[]): Match[] {
  return guides
    .filter(
      (g) =>
        g.verified &&
        g.published &&
        g.mode.includes(intake.mode) &&
        (intake.mode !== 'in-person' || normalized(g.city) === normalized(intake.city)),
    )
    .map((guide) => {
      const goal = normalized(intake.goal)
      const subject = guide.subjects.some((s) => normalized(s) === goal)
        ? 40
        : guide.subjects.some((s) => goal.includes(normalized(s)) || normalized(s).includes(goal))
          ? 30
          : 0
      const level = guide.levels.includes(intake.level) ? 20 : 0
      const overlap = intake.availability.filter((s) => guide.availability.includes(s)).length
      const availability = intake.availability.length
        ? Math.round((20 * overlap) / intake.availability.length)
        : 0
      const language = guide.languages.includes(intake.language) ? 10 : 0
      const budget = guide.rate <= intake.budget ? 10 : 0
      const breakdown = { subject, level, availability, language, budget }
      const parts = [
        subject
          ? `Teaches ${intake.goal}${level ? ` to ${intake.level.toLowerCase()} learners` : '; your level needs discussion'}`
          : 'Subject is outside this guide’s listed expertise',
        availability
          ? `shares ${overlap} preferred time${overlap === 1 ? '' : 's'}`
          : 'offers alternative times',
        language ? `speaks ${intake.language}` : 'language may need discussion',
        budget ? (guide.rate === 0 ? 'guides for free' : 'fits your budget') : 'above your budget',
      ]
      return {
        guide,
        score: Object.values(breakdown).reduce((a, b) => a + b, 0),
        breakdown,
        reason: parts.join(', ') + '.',
      }
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.guide.rating - a.guide.rating ||
        a.guide.id.localeCompare(b.guide.id),
    )
}
export function makeGroups(
  members: Member[],
  count: number,
  guides: Guide[],
  goal: string,
): Group[] {
  if (
    !members.length ||
    !guides.length ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > members.length
  )
    throw new Error('Choose at least one guide and between 1 and the member count groups.')
  const buckets: Member[][] = Array.from({ length: count }, () => [])
  const ordered = [...members].sort(
    (a, b) => a.level.localeCompare(b.level) || a.id.localeCompare(b.id),
  )
  for (const member of ordered) {
    const minSize = Math.min(...buckets.map((b) => b.length))
    const candidates = buckets.map((b, i) => ({ b, i })).filter(({ b }) => b.length === minSize)
    candidates.sort((a, b) => {
      const fit = (bucket: Member[]) =>
        -bucket.filter((m) => m.level === member.level).length * 10 +
        bucket.filter((m) => m.availability.some((s) => member.availability.includes(s))).length *
          2 +
        bucket.filter((m) =>
          m.interests.split(',').some((s) => member.interests.includes(s.trim())),
        ).length
      return fit(b.b) - fit(a.b) || a.i - b.i
    })
    candidates[0].b.push(member)
  }
  const used = new Set<string>()
  return buckets.map((bucket, i) => {
    const times = [...new Set(bucket.flatMap((m) => m.availability))].sort(
      (a, b) =>
        bucket.filter((m) => m.availability.includes(b)).length -
          bucket.filter((m) => m.availability.includes(a)).length || a.localeCompare(b),
    )
    const available = guides.filter((g) => !used.has(g.id))
    const ranked = matchGuides(
      {
        goal,
        level: 'Beginner',
        why: 'Group learning',
        language: 'English',
        budget: 10000,
        availability: times.slice(0, 1),
        mode: 'online',
        city: '',
      },
      available.length ? available : guides,
    )
    const best = ranked[0]?.guide
    if (!best) throw new Error('Selected guides are no longer available. Match guides again.')
    used.add(best.id)
    return {
      id: `group-${i + 1}`,
      name: `Learning circle ${i + 1}`,
      memberIds: bucket.map((m) => m.id),
      guideId: best.id,
      explanation: `${bucket.length} learners with ${new Set(bucket.map((m) => m.level)).size} experience levels for peer support. ${times[0]} has the strongest shared availability. Shared interests shape the practice; ${best.name} scores ${ranked[0].score}/100 for ${goal} and the group schedule.`,
    }
  })
}
