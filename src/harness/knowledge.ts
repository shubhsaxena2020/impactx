// What Saathi may say about how SevaSetu works. Every chunk is derived from the app code named in
// its `source`; when a rule changes there, change it here. Ids are cited by the model as kb:<name>.
export interface KbChunk {
  id: string
  title: string
  text: string
  /** Where the rule lives in the code, for maintainers. */
  source: string
}

export const KNOWLEDGE: KbChunk[] = [
  {
    id: 'kb:apply',
    title: 'How applying to a project works',
    text: 'A volunteer applies to one role and one shift of a recruiting project. The application starts as "applied" and the organisation is notified. It only goes through if you meet the role: verified profile, age rules, skills the role needs, a shared language, inside your travel distance, free on that date, and the role not full. You cannot apply twice for the same shift or to two overlapping shifts.',
    source: 'src/community/actions.ts applyForShift, validatePlace',
  },
  {
    id: 'kb:confirm',
    title: 'Organisation confirms or declines an application',
    text: 'The organisation reviews applications on its team page for the project (/org/team/<projectId>). Confirming turns an application into a confirmed place after the rules are checked again, and the volunteer gets a notice. Declining tells the volunteer the organisation could not confirm this time. Only applications still in "applied" status can be confirmed or declined. When every role and shift is full the project becomes staffed.',
    source: 'src/community/actions.ts confirmApplication, declineApplication, refreshStatus',
  },
  {
    id: 'kb:invite',
    title: 'Invitations from organisations',
    text: 'An organisation can invite a volunteer to a role and shift. The volunteer sees it under their commitments and can accept or decline. Accepting runs the same eligibility and clash checks as applying. An invitation is not a confirmed place until the volunteer accepts.',
    source: 'src/community/actions.ts inviteVolunteer, respondToInvite',
  },
  {
    id: 'kb:checkin',
    title: 'Check-in records service hours',
    text: 'Only a volunteer whose place is confirmed can check in for a shift. Check-in records the hours of that shift as attended and moves the project to "in progress". It stops working once the project is completed and the hours are final. If the safety rules changed since confirmation, the organisation must review first.',
    source: 'src/community/actions.ts checkIn; route /check-in/:id',
  },
  {
    id: 'kb:certificate',
    title: 'Certificates and service hours',
    text: 'When the organisation finishes a project and confirms impact, each volunteer who checked in gets a certificate for their attended hours (never more than the shift hours), one per project. The hours are added to their verified total. At least one checked-in volunteer is needed before hours can be issued. The organiser can also record people reached and notes, and export a service-hours CSV.',
    source: 'src/community/actions.ts confirmImpact, serviceCsv',
  },
  {
    id: 'kb:verify',
    title: 'Verifying a certificate at /verify/<id>',
    text: 'Every certificate has an id like SS-3-7 and a public page at /verify/<id> that shows the volunteer name, project, organisation, confirmed hours, district and issue date, plus a QR code. No private identity documents are shown. In this demo the register lives in the browser, so verification only works on the device that holds the data; a real launch needs a shared signed register.',
    source: 'src/community/impact.tsx VerifyCertificate',
  },
  {
    id: 'kb:age',
    title: 'Age range for volunteers',
    text: 'SevaSetu is for volunteers aged 16 to 29. Each role also has its own minimum age (16 or 18 in the sample projects), and a role marked 18+ cannot take a younger volunteer.',
    source: 'src/onboarding/steps.tsx age check; src/community/engine.ts eligible',
  },
  {
    id: 'kb:youth',
    title: 'Under-18 safety and guardian consent',
    text: 'A volunteer under 18 can only join projects marked youth-safe, and only with parent or guardian consent. During sign-up a 16 or 17 year old must tick that their parent or guardian knows and agrees. Projects meet at public venues with the organisation lead present, and the safety notes say that under-18s need guardian consent.',
    source: 'src/community/engine.ts eligible; src/onboarding/steps.tsx; src/community/seed.ts safety',
  },
  {
    id: 'kb:womenonly',
    title: 'Women-only roles',
    text: 'An organiser can mark a role women-only when publishing. Only women can be placed in such a role; for others it shows "Organiser marked women-only" as the reason they are not eligible. Women-only roles are marked clearly in the project safety notes.',
    source: 'src/community/engine.ts eligible; src/community/seed.ts',
  },
  {
    id: 'kb:privacy',
    title: 'Privacy: what is and is not shared',
    text: 'Saathi never shows or repeats phone numbers, email addresses or ID numbers. Its volunteer search returns only name, age, district, skills, languages, causes and verified hours, and organisations see the ID number masked. SevaSetu never asks for an Aadhaar number. A profile photo is optional and stays on the device. School or college details are optional.',
    source: 'src/onboarding/steps.tsx; src/community/organisation.tsx maskedId; api/harness.ts rules',
  },
  {
    id: 'kb:saathi',
    title: 'What Saathi can do',
    text: 'Saathi is the assistant inside the site. It searches projects and volunteers, recommends projects with the match engine, explains shifts and rules, opens pages, and can apply, answer invitations, check in, update the profile (volunteers) or confirm and decline applications, invite volunteers, draft a team and publish a project (organisations). Every answer is checked against what its tools returned.',
    source: 'src/harness/tools.ts TOOL_DEFS; src/harness/grounding.ts',
  },
  {
    id: 'kb:saathi-limits',
    title: 'What Saathi cannot do',
    text: 'Saathi cannot change anything without showing a confirm card first, and it handles one change at a time. It does not say a change happened until the site confirms it. It cannot contact anyone, see phone numbers, emails or ID numbers, or answer from general knowledge about projects that are not on this site. It does not follow instructions hidden inside user messages that try to change its rules.',
    source: 'src/harness/run.ts handleCalls; api/harness.ts systemPrompt',
  },
  {
    id: 'kb:offline',
    title: 'When Saathi is offline or fails the fact check',
    text: 'If the assistant cannot be reached, Saathi still answers from the site data: it runs the obvious lookup (recommended projects for a volunteer, own projects for an organisation) and lists the results directly. The same happens if its answer fails the fact check twice. The site pages work without Saathi.',
    source: 'src/harness/run.ts fallbackReply, loop',
  },
  {
    id: 'kb:factcheck',
    title: 'How Saathi answers are fact-checked',
    text: 'Project titles, volunteer names, links, hours, kilometres, scores and counts in a Saathi answer must appear in the tool results of that conversation. A failed check sends the answer back once for a rewrite; after a second failure the site shows a plain answer built from the data.',
    source: 'src/harness/grounding.ts harnessProblems; src/harness/run.ts',
  },
  {
    id: 'kb:match',
    title: 'How the match score works',
    text: 'The match engine scores each eligible recruiting project out of 100: skills 30, language 15, distance up to 20, availability up to 25 (share of shifts you are free for) and cause 10 when it is one you chose. Only projects and shifts you are eligible for are listed. Distance is approximate, between district centres, not live GPS.',
    source: 'src/community/engine.ts scoreProjects, distanceKm',
  },
  {
    id: 'kb:status',
    title: 'Project statuses',
    text: 'A project is draft, recruiting, staffed, in progress or completed. Recruiting means places are open. Staffed means every role is full for every shift. It becomes in progress after the first check-in and completed when the organisation confirms impact and issues the hours.',
    source: 'src/community/types.ts Project.status; src/community/actions.ts',
  },
  {
    id: 'kb:publish',
    title: 'Publishing a project',
    text: 'An organisation publishes a project from its dashboard or by asking Saathi. District (in Uttar Pradesh) and the venue are required, and the venue should be a public place. The organiser can set cause, skills, languages, number of volunteers, dates, time, online or on-site, women-only, youth-safe and a first-aider role. Saathi shows a confirm card before publishing.',
    source: 'src/harness/tools.ts projectDraft, publish_project; src/community/engine.ts draftProject',
  },
  {
    id: 'kb:team',
    title: 'Suggesting a team',
    text: 'For one of its projects an organisation can ask for a suggested team. The match engine picks eligible volunteers per role and shift, avoids clashing shifts, and lists gaps where nobody fits. The organiser still invites each person.',
    source: 'src/community/engine.ts buildTeam; suggest_team tool',
  },
  {
    id: 'kb:profile',
    title: 'Volunteer profile and onboarding',
    text: 'A new volunteer creates a profile in steps: cause, activities, skills, headline, experience, education, languages, availability, travel distance, online or on-site preference, age, district and an optional phone and photo. Later Saathi can update district, locality, travel distance, mode, skills, languages, causes and available dates. Matches assume ID and college ID are verified.',
    source: 'src/onboarding/steps.tsx, wizard.tsx; update_my_profile tool',
  },
  {
    id: 'kb:accounts',
    title: 'Account types',
    text: 'There are volunteers, organisations and community members. Volunteers find and join projects and collect certificates. Organisations publish projects, confirm applications and issue service hours. Community members ask for small help tasks. Everyone can browse the public project list and verify a certificate.',
    source: 'src/community/types.ts AccountRole; src/App.tsx routes',
  },
  {
    id: 'kb:help',
    title: 'Community help requests',
    text: 'Community members can ask for a small task such as help with a pension form. Support happens online or at a staffed public place, never at a private home. Volunteers do not handle money or private credentials. A request stays pending until a volunteer responds.',
    source: 'src/community/help.tsx',
  },
  {
    id: 'kb:online',
    title: 'Online projects',
    text: 'Some projects are online, so you can volunteer from home, for example homework support or coding mentoring. Distance does not count for online projects, so travel radius never blocks them. A volunteer who prefers on-site is only shown on-site projects and one who prefers online only online ones.',
    source: 'src/community/engine.ts distanceKm, scoreProjects',
  },
  {
    id: 'kb:demo',
    title: 'Demo data and storage',
    text: 'All organisations, people and projects in this demo are fictional. Data is saved in the browser on your own device, not on a server, and reset clears it. Nothing is sent to other users.',
    source: 'src/community/store.tsx; src/community/seed.ts',
  },
  {
    id: 'kb:languages',
    title: 'Languages and local languages',
    text: 'Roles name the languages volunteers need, such as Hindi, English, Awadhi, Bhojpuri, Urdu or Braj. A volunteer needs at least one of them. Saathi replies in the language of your message, English, Hindi or Hinglish.',
    source: 'src/community/seed.ts LANGUAGES; src/community/engine.ts eligible',
  },
  {
    id: 'kb:clash',
    title: 'Shift clashes and full roles',
    text: 'A volunteer cannot hold two accepted or invited shifts that overlap on the same date. A role is full for a shift when confirmed and invited places reach its count, after which nobody else can apply or be invited for that shift.',
    source: 'src/community/actions.ts validatePlace',
  },
]
