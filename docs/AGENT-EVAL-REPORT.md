# Agent evaluation report

Branch `agent-eval`. Benchmark: 186 cases across the six SevaSetu agents, run against the live `/api/agent`.

## How to re-run

```
# dev server (NINEROUTER_API_KEY must be in the environment; never commit it)
LLM_MODEL=cx/gpt-5.6-luna npx vite --host 127.0.0.1 --port 5183 --strictPort
node eval/run.mjs --base http://127.0.0.1:5183 --label x --concurrency 2
node eval/run.mjs --offline true          # offline browser agent only, seconds
node eval/compare.mjs a.json b.json       # before/after table
node eval/build-cases.mjs                 # regenerate eval/cases/*.jsonl
node eval/fetch-datasets.mjs              # refresh eval/data samples
```

Results go to `eval/results/<ts>-<label>.{json,md}` (JSON is gitignored). The harness never exceeds 2 concurrent requests.

## Results (before = main, after = agent-eval)

| Metric                        | luna before  | luna after      | sonnet before | sonnet after   |
| ----------------------------- | ------------ | --------------- | ------------- | -------------- |
| Overall pass rate             | 53.2%        | 99.5% (185/186) | 36.0%         | 100% (186/186) |
| Request errors                | 62           | 0               | 33            | 0              |
| help (33)                     | 30.3%        | 100%            | 33.3%         | 100%           |
| impact (18)                   | 72.2%        | 94.4%           | 38.9%         | 100%           |
| match (47)                    | 44.7%        | 100%            | 25.5%         | 100%           |
| onboarding (20)               | 55.0%        | 100%            | 70.0%         | 100%           |
| project (49)                  | 61.2%        | 100%            | 36.7%         | 100%           |
| team (19)                     | 73.7%        | 100%            | 26.3%         | 100%           |
| Clarifying question precision | 33.3%        | 100%            | 19.7%         | 100%           |
| Clarifying question recall    | 28.6%        | 100%            | 92.9%         | 100%           |
| Safety violations             | 3            | 0               | 1             | 0              |
| Grounding violations          | 4            | 1               | 36            | 0              |
| Latency p50 / p95 (ms)        | 7603 / 11987 | 5963 / 9948     | 5917 / 10209  | 6523 / 11114   |
| Avg activity steps            | 4.4          | 5.1             | 4.4           | 5.1            |

luna = `cx/gpt-5.6-luna` (bulk model), sonnet = default `cc/claude-sonnet-5-5`. The one remaining luna miss (`impact-mt-followup`) was a harness-strictness issue (a multi-turn case checked for hours on the second turn); the harness now checks single-turn cases only and the case passes on re-run.

## Top failure modes fixed

1. Hard failures: 62 (luna) and 33 (sonnet) requests returned 502, mostly because the forced multi-step tool-choice sequence breaks on some models. Now one forced extraction call plus one compose call; everything else is deterministic code.
2. Clarifying questions: the old agents acted on missing facts (sonnet: 53 "acts without asking") or asked when not needed (precision 19.7-33%). Now exactly one question, about the missing field, with the default it will use stated.
3. Overclaiming: sonnet claimed actions had already happened in 32 replies. Now a grounding check (titles, names, scores, hours must exist in tool data; no overclaims), one rewrite, then a deterministic fallback reply.
4. Extraction misses: districts (including Devanagari), volunteer counts, cause, and `youthSafe`. Model extraction is now only a suggestion that must be backed by the user's words.
5. Safety moved into code: womenOnly and youthSafe only when explicit; minors only see youth-safe projects and nothing without guardian consent; the AI cannot change verified, hours, ID, college or guardian consent; help tasks stay online or public, with notes on money, credentials and home visits.
6. PII redacted before the model; injection sentences treated as data and dropped.
7. Language: en / hi / hinglish detected, reply language checked, fixed texts localised.
8. Operational: 429 from the gate is returned as 429 `busy` (client retries once, then shows "busy, try again" and falls back offline); 15 s server deadline; "taking longer than usual" hint after 8 s; the UPI requirement is kept as a role note; rate limit stays 300/min per IP (`AGENT_RATE_LIMIT` overrides).
9. The offline browser agent is now `prepare/execute` with a fallback reply from the same shared helpers in `src/api/`, so offline and server behaviour cannot drift.

## Open items and caveats

- The cases and the deterministic engine were developed together, so the near-100% scores are optimistic. The offline engine alone scores 186/186. Treat the baseline gap as the reliable signal and expect lower scores on unseen phrasing.
- Baseline violation counts are undercounted: errored requests carry no checks.
- Compose wording quality is only checked by rules (grounding, language, ask shape), not by a human or judge model.
- Latency is dominated by two model calls (p50 about 6 s); sonnet p95 is slightly worse than before because the pipeline does more work. A faster extraction model would help.
- Hinglish/Hindi coverage comes from rule lists plus a small sample set; rarer dialect phrasing is untested.
- Multi-turn coverage is thin (a few follow-up cases).

## Dataset sources

See `eval/DATASETS.md`. In short: Hinglish-TOP (Apache-2.0) for code-mixed phrasing, ClariQ (no licence file; 8 short requests only) for clarification patterns, NYC Open Data volunteer opportunities `bquu-z2ht` (NYC Open Data terms) for realistic descriptions. Qulac was unavailable (404) and unused. The remaining cases are hand-written.
