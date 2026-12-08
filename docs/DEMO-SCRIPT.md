# SevaSetu recording walkthrough

Start `npm run dev -- --port 5180 --strictPort`. Keep 9Router running with its existing environment credential. Open http://127.0.0.1:5180. Use a fresh browser context or Settings → Reset demo data before recording. No deployment is needed.

## 1. Show the bridge

Landing: SevaSetu by team Strangers, black/navy AI Kaushal styling, animated gradient waves and the 3D network. Explain: “AI works through tools. It suggests; people decide.”

## 2. A learner finds a guide

Choose Learner Sneha Kapoor. In the assistant, use this message:

> I’m in class 11 in Lucknow, want to learn Python from scratch. Hindi or English is fine, I’m free on weekend mornings and can’t pay much.

Wait for the real response and watch **Agent at work** reveal the profile, search, scoring and explanation tools. Point out the model label and deterministic score breakdowns. Click **Review these matches**, compare two guides, then request one.

Open the guide’s demo workspace. Point out the incoming-call learner brief. Accept, start the session, save a note, end the session and fill the guide’s summary. Switch back to Sneha and open Learning journal → session results → Verify certificate. This remains a simulated call; the agent model call is real.

Optional clarification demonstration: send only “Python” in a fresh learner chat. The agent asks for missing information instead of inventing preferences. “Prefer a form?” preserves the manual path.

## 3. A whole cohort

Switch to Organisation admin Ritika Sharma. Visit Learning circles (`/org/groups`). Send:

> Make 6 balanced groups from our current cohort. Mix levels, use shared free time, and flag anything I need to decide.

Show the member parser, guide ranking, grouping and review tools. Point to **Needs your decision**. Move one person to another group, acknowledge consent/schedule decisions and click **Confirm and create groups**. Schedule a group session, open results, record attendance and complete the demo session. Download the CSV.

Optional messy list demonstration (use a new draft, and note that confirming imported members replaces the current list):

```text
Make 2 balanced groups for these Python learners.
Asha, asha@example.com, Beginner, Python, Sat morning
Dev <dev@example.com>; Advanced; Python; Sun evening; age 17
???
Tara, tara@example.com, Intermediate, Python, Sat morning
```

The agent flags the unreadable row, Dev’s guardian-consent requirement and any timetable conflict. It never creates a person from `???`.

## 4. A guide gets a head start

Switch to New guide Shubh Kumar. Paste:

> I am Kavya Singh from Lucknow, a software engineer with 5 years of Python teaching. I teach beginners in Hindi and English, online on weekend mornings, for free sessions. I help learners build practical projects.

Show profile drafting and the formalities check. Edit a draft field, point out its confidence label, then **Apply draft to my profile**. Step through expertise, languages, availability and pricing. Use sample files and a sample ID number for the simulated verification, submit, wait for review and explicitly publish.

## Fallback and reset

If the model is unavailable, every agent displays **Offline demo agent (AI unavailable)** and still runs deterministic tools. Say that it is the offline demo; do not describe it as a live AI call. Real calls normally finish within the server’s 25-second budget. Retry after a minute if the per-IP demo rate limit is reached.

The supplied designer wordmark and favicon are included in `public/`. The text wordmark remains the image-error fallback. The app never uploads document contents, starts a real camera call or transfers money.
