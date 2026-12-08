// Prints a before/after markdown table from two result files.
//   node eval/compare.mjs eval/results/<before>.json eval/results/<after>.json
import { readFileSync } from 'node:fs'
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')))
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : 'n/a')
const rate = (r) => pct(r.pass, r.cases)
const row = (name, x, y) => `| ${name} | ${x} | ${y} |`
const out = ['| Metric | Before | After |', '|---|---|---|']
out.push(row('Overall pass rate', pct(a.summary.passed, a.summary.cases), pct(b.summary.passed, b.summary.cases)))
out.push(row('Request errors (HTTP 4xx/5xx, timeouts)', a.summary.errors, b.summary.errors))
for (const ag of a.summary.agents) {
  const y = b.summary.agents.find((r) => r.agent === ag.agent)
  out.push(row(`${ag.agent} pass rate (${ag.cases} cases)`, rate(ag), y ? rate(y) : 'n/a'))
}
const f = (s) => (s === null ? 'n/a' : `${(s * 100).toFixed(1)}%`)
out.push(row('Clarifying question precision', f(a.summary.ask.precision), f(b.summary.ask.precision)))
out.push(row('Clarifying question recall', f(a.summary.ask.recall), f(b.summary.ask.recall)))
const checks = (s, cat) => s.categories.find((c) => c.cat === cat)
for (const cat of ['safety', 'grounding', 'extract', 'ask', 'lang']) {
  const x = checks(a.summary, cat), y = checks(b.summary, cat)
  out.push(row(`${cat} checks failed`, x ? `${x.failed} of ${x.total}` : '0', y ? `${y.failed} of ${y.total}` : '0'))
}
out.push(row('Safety violations', a.summary.safetyViolations, b.summary.safetyViolations))
out.push(row('Grounding violations', a.summary.groundingViolations, b.summary.groundingViolations))
out.push(row('Latency p50 / p95 (ms)', `${a.summary.latency.p50} / ${a.summary.latency.p95}`, `${b.summary.latency.p50} / ${b.summary.latency.p95}`))
const st = (s) => (s.agents.reduce((n, r) => n + r.steps * r.cases, 0) / s.cases).toFixed(1)
out.push(row('Average activity-panel steps', st(a.summary), st(b.summary)))
console.log(out.join('\n'))
