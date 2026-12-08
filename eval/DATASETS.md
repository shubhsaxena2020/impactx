# Evaluation dataset sources

The benchmark in `eval/cases/*.jsonl` (186 cases, built by `eval/build-cases.mjs`) is mostly hand-written
to cover SevaSetu's own rules (district and cause extraction, one clarifying question, under-18 safety,
women-only roles, help-request safety, grounding, prompt injection, Hindi and Hinglish). Public datasets were
used only to make some inputs more realistic. `node eval/fetch-datasets.mjs` downloads them over HTTPS from the
official sources and writes small deterministic samples to `eval/data/`. The raw downloads go to `eval/raw/`,
which is git-ignored (both raw files are 1.9 to 2.4 MB; they are not committed).

| Source | URL | Licence | What we used | Where |
|---|---|---|---|---|
| Google Hinglish-TOP (human annotated test split) | https://github.com/google-research-datasets/Hinglish-TOP-Dataset | Apache-2.0 (as reported by the GitHub licence API for the repository) | 16 short code-mixed requests (`cs_query`), for example "Kya hawaii me raining ho rahi hai?". 8 are used as off-domain Hinglish inputs (timers, weather, alarms) sent to the match and help agents. The agent must not invent projects or people and must answer in Hinglish. | `eval/data/hinglish-top-sample.json`, cases `match-htop-*`, `help-htop-*` |
| ClariQ (Aliannejadi et al., SCAI 2020), `train.tsv` | https://github.com/aliannejadi/ClariQ | The repository carries no licence file. Treated as research data: only 8 very short ambiguous initial requests (clarification need 4) are used; its clarifying questions are not reused or redistributed. | Vague, under-specified requests such as "figs" or "I'm interested in dinosaurs". The help agent must ask exactly one clarifying question with a default; the match agent must not invent projects. | `eval/data/clariq-sample.json`, cases `help-clariq-*`, `match-clariq-*` |
| NYC Service, "Volunteer Opportunities (Historical)" on NYC Open Data (dataset `bquu-z2ht`) | https://data.cityofnewyork.us/resource/bquu-z2ht.json | NYC Open Data terms of use (public data, no usage restriction) | 8 real volunteer-opportunity summaries ("Helping children 6-12 design a stage...") rewritten as organiser requests placed in Uttar Pradesh districts, to test project drafting from realistic, unstructured descriptions. Counts come from the dataset's `vol_requests`. | `eval/data/nyc-volunteer-sample.json`, cases `project-nyc-*` |
| Qulac | https://github.com/aliannejadi/qulac | n/a | Not used: the raw data file was not available at its documented path (HTTP 404), so ClariQ alone covers clarification-style inputs. | n/a |

Everything else (organisations, volunteers, projects) is the synthetic seed data of the app itself
(`src/community/seed.ts`); all names are fictional.

## Case format

```
{ id, agent, tags[], turns[], ctx, expect }
```

`turns` are sent one by one exactly as the app does (assistant reply and the carried profile/draft/help state are
added by the harness). `ctx` selects the profile (`v0` verified demo volunteer, `new`, `blank`, or overrides such as
`{ "base": "v0", "age": 17, "guardianConsent": false }`), the project, assignments and organiser notes. `expect` holds
the machine-checkable expectations; the full list is implemented in `eval/run.mjs` (`check()`).
