import type { CommunityState } from '../community/types'

/** Everything the tools returned in this conversation, flattened for checking. */
export interface Evidence {
  text: string
  numbers: Set<number>
  ids: Set<string>
}
export function collectEvidence(toolResults: string[], userText: string): Evidence {
  const text = `${toolResults.join('\n')}\n${userText}`
  const numbers = new Set([...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])))
  const ids = new Set([...toolResults.join('\n').matchAll(/"(?:id|projectId|volunteerId|assignmentId)":"([^"]+)"/g)].map((m) => m[1]))
  return { text: text.toLowerCase(), numbers, ids }
}

/**
 * Checks a final answer against the evidence: any project title or volunteer name that exists on
 * the site must have come from a tool, every linked id must be one a tool returned, every count of
 * hours, km, score or volunteers must appear in the evidence, and it may only say an action happened
 * if a confirmed action ran.
 */
export function harnessProblems(
  reply: string,
  ev: Evidence,
  state: Pick<CommunityState, 'projects' | 'volunteers'>,
  actionsDone: string[],
) {
  const problems: string[] = []
  const lower = reply.toLowerCase()
  for (const p of state.projects)
    if (p.title.length > 6 && lower.includes(p.title.toLowerCase()) && !ev.text.includes(p.title.toLowerCase()))
      problems.push(`"${p.title}" was not returned by a tool.`)
  for (const v of state.volunteers)
    if (v.name.includes(' ') && reply.includes(v.name) && !ev.text.includes(v.name.toLowerCase()))
      problems.push(`${v.name} was not returned by a tool.`)
  for (const m of reply.matchAll(/\]\(\/(?:projects|org\/team|org\/project|verify)\/([\w-]+)\)/g))
    if (!ev.ids.has(m[1])) problems.push(`Link to ${m[1]} is not a record a tool returned.`)
  for (const m of reply.matchAll(/kb:[\w-]+/g))
    if (!ev.ids.has(m[0])) problems.push(`${m[0]} is not a help note a tool returned.`)
  for (const m of reply.matchAll(
    /(\d+(?:\.\d+)?)\s*(?:\/\s*100|out of 100|(?:verified |service |volunteer )?(?:hours?|hrs?|km|volunteers?|people|places?|shifts?|applicants?|certificates?)\b)/gi,
  ))
    if (!ev.numbers.has(Number(m[1]))) problems.push(`${m[0].trim()} is not in the tool data.`)
  if (
    !actionsDone.length &&
    /\b(?:i(?:'ve| have)|has been|have been|was|were|is now|are now)\s+(?:successfully\s+)?(?:applied|published|invited|confirmed|accepted|declined|checked in|updated|sent)\b/i.test(reply)
  )
    problems.push('It says an action happened, but no action was confirmed.')
  return problems
}
