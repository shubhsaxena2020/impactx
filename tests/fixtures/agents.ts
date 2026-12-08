import type { AgentRequest, AgentResponse, AgentStep } from '../../src/api/agent-schema'
import { defaultIntake, seedDatabase } from '../../src/api/seed'
import { matchGuides, makeGroups } from '../../src/api/engine'

const step = (name: string, summary: string): AgentStep => ({
  kind: 'tool',
  name,
  input: {},
  summary,
  ms: 12,
})
export function fixture(request: AgentRequest): AgentResponse {
  const db = seedDatabase()
  if (request.agent === 'match') {
    if (request.messages.length === 1 && request.messages[0].content === 'Python')
      return {
        reply: 'Are you a beginner, intermediate or advanced learner?',
        model: 'cc/claude-sonnet-5-5',
        steps: [
          step(
            'update_learner_profile',
            'Subject: Python. Four preferences still need confirmation.',
          ),
          step('ask_learner', 'Please confirm your experience level.'),
        ],
        data: {
          profile: { goal: 'Python' },
          missing: ['level', 'language', 'availability', 'budget'],
          question: 'Are you a beginner, intermediate or advanced learner?',
        },
      }
    const profile = { ...defaultIntake, language: 'Hindi', budget: 0, city: 'Lucknow' }
    return {
      reply:
        'I found three verified Python guides using your preferences. Aarav and Aryan fit both weekend mornings; Avni shares Saturday morning. Compare their engine scores below. You choose who to contact.',
      model: 'cc/claude-sonnet-5-5',
      steps: [
        step('update_learner_profile', 'Python, Beginner, Hindi, free sessions, weekend mornings.'),
        step('search_guides', 'Found 40 verified guides.'),
        step('score_guides', 'Scored 40 guides; 3 recommendations.'),
        step(
          'explain_match',
          'Aarav teaches Python to beginners, speaks Hindi and shares two free times.',
        ),
      ],
      data: { profile, matches: matchGuides(profile, db.guides).slice(0, 3), missing: [] },
    }
  }
  if (request.agent === 'group') {
    const members = request.context?.cohort?.members ?? db.organizations[0].members
    const count = request.context?.cohort?.count ?? 6
    const groups = makeGroups(
      members,
      count,
      db.guides.filter((g) => ['guide-1', 'guide-11', 'guide-21'].includes(g.id)),
      'Python',
    )
    return {
      reply: `I drafted ${count} balanced groups from ${members.length} real member records. Review the schedule and consent decisions, move anyone who needs a different group, then confirm. Nothing is saved yet.`,
      model: 'cc/claude-sonnet-5-5',
      steps: [
        step('parse_members', `${members.length} real members ready; 0 rows skipped.`),
        step('match_guides_for_cohort', 'Ranked 3 verified guides.'),
        step('make_groups', `Made ${count} balanced draft groups.`),
        step('flag_for_review', 'Two decisions need your review.'),
      ],
      data: {
        members,
        groups,
        issues: [
          'A guide leads multiple groups. Confirm separate session times before scheduling.',
          'Confirm guardian consent for anyone under 18.',
        ],
        unparsed: [],
      },
    }
  }
  if (request.context?.learner) {
    const l = request.context.learner
    const brief = `${l.name} wants to learn ${l.goal}. ${l.level ?? 'Confirm level'} · ${l.language ?? 'Confirm language'}. Start by discussing their goal.`
    return {
      reply: brief,
      model: 'cc/claude-sonnet-5-5',
      steps: [step('brief_for_guide', brief)],
      data: { brief },
    }
  }
  return {
    reply:
      'AI draft, you confirm. I extracted your Python teaching experience, Hindi and English, and weekend mornings. Review the editable fields and apply the draft. ID and credentials still need your input.',
    model: 'cc/claude-sonnet-5-5',
    steps: [
      step('draft_guide_profile', 'Drafted 10 profile fields with confidence labels.'),
      step('check_formalities', 'Three verification items are still missing.'),
    ],
    data: {
      guideDraft: {
        fields: {
          name: 'Kavya Singh',
          title: 'Python teacher and software engineer',
          city: 'Lucknow',
          bio: 'I help beginners learn Python through patient explanations and practical projects.',
          subjects: ['Python'],
          levels: ['Beginner'],
          languages: ['Hindi', 'English'],
          availability: ['Sat morning', 'Sun morning'],
          rate: 0,
          mode: ['online'],
        },
        confidence: {
          name: 'high',
          title: 'medium',
          city: 'high',
          bio: 'medium',
          subjects: 'high',
          levels: 'high',
          languages: 'high',
          availability: 'high',
          rate: 'high',
          mode: 'high',
        },
      },
      formalities: ['ID number', 'Identity document', 'Credential or certificate'],
    },
  }
}
