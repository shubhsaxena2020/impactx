import { Link } from 'react-router'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Camera, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { CAUSES, LANGUAGES, SKILLS } from '../community/seed'
import type { Cause, EducationEntry, PastVolunteering, ProfileDraft } from '../community/types'
import {
  ACTIVITIES,
  CAUSE_BLURB,
  EDU_LEVELS,
  HOURS_OPTIONS,
  LEVELS,
  MAX_SKILLS,
  TIME_SLOTS,
  TRAVEL_OPTIONS,
  UP_DISTRICTS,
  WEEKDAYS,
  cleanPhone,
  monthYear,
} from './data'
import type { StepSlug } from './data'
import {
  Avatar,
  Check_,
  ChipToggle,
  FieldError,
  Modal,
  SelectField,
  TextArea,
  TextField,
} from './ui'

export type Errors = Record<string, string>
export interface StepProps {
  p: ProfileDraft
  set: (patch: Partial<ProfileDraft>) => void
  errors: Errors
  name: string
  goNext: () => void
}

export function validateStep(slug: StepSlug, p: ProfileDraft): Errors {
  const e: Errors = {}
  if (slug === 'causes' && !p.cause) e.cause = 'Choose the cause you care about most.'
  if (slug === 'skills' && p.skills.length === 0) e.skills = 'Pick at least one skill.'
  if (slug === 'headline' && p.headline.trim().length < 10)
    e.headline = 'Write at least 10 characters, for example “Weekend maths tutor and phone helper”.'
  if (slug === 'languages' && p.languages.length === 0) e.languages = 'Add at least one language.'
  if (slug === 'bio' && p.bio.trim().length < 100)
    e.bio = `Too short. A good bio is at least 100 characters (${100 - p.bio.trim().length} more to go).`
  if (slug === 'availability') {
    if (!p.weekdays.length) e.weekdays = 'Choose at least one day.'
    if (!p.timeSlots.length) e.timeSlots = 'Choose at least one time of day.'
  }
  if (slug === 'location') {
    const age = Number(p.age)
    if (!p.age.trim()) e.age = 'Enter your age.'
    else if (!Number.isInteger(age) || age < 16 || age > 29)
      e.age = 'SevaSetu is for volunteers aged 16 to 29.'
    else if (age < 18 && !p.guardianConsent)
      e.guardian = 'A parent or guardian must agree before you can volunteer.'
    if (!p.district) e.district = 'Choose your district.'
    if (!p.locality.trim()) e.locality = 'Enter your area, town or village.'
    if (p.phone.trim() && !/^[6-9]\d{9}$/.test(p.phone.trim()))
      e.phone = 'Enter a 10-digit mobile number, or leave it empty.'
  }
  return e
}

const toggle = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v]

export const HEADINGS: Record<StepSlug, { h: string; sub: string }> = {
  start: {
    h: 'How would you like to tell us about yourself?',
    sub: 'Organisers pick volunteers by skills, availability and area. It takes about 5 minutes, and you can edit everything before your profile goes live.',
  },
  causes: {
    h: 'Which cause matters most to you?',
    sub: 'Pick one main cause, then up to three things you would like to do. We use this to suggest projects.',
  },
  skills: {
    h: 'What skills can you share?',
    sub: 'Pick the skills you are comfortable using. Organisers see these first.',
  },
  headline: {
    h: 'Add a headline that says who you are',
    sub: 'One line that tells organisers what you do best. Keep it simple and honest.',
  },
  experience: {
    h: 'Have you volunteered before?',
    sub: 'Add any community, school, college or NSS work. It helps organisers trust you. If this is your first time, skip for now.',
  },
  education: {
    h: 'Tell us about your education',
    sub: 'Add your school or college. This is optional and stays visible only to organisers you apply to.',
  },
  languages: {
    h: 'Which languages do you speak?',
    sub: 'Many projects need Hindi and a local language. Tell us how well you speak each one.',
  },
  bio: {
    h: 'Great. Now write a short bio.',
    sub: 'Help organisers get to know you. What do you enjoy helping with, and what have you learned from it? You can edit this later.',
  },
  availability: {
    h: 'When can you volunteer?',
    sub: 'Tell us your usual days and times. You choose each project’s shifts yourself later.',
  },
  location: {
    h: 'A few last details',
    sub: 'Your exact address is never shown. We use your district and area to find projects near you.',
  },
}

export const TIPS: Record<StepSlug, string> = {
  start:
    'A complete profile gets noticed faster. Organisers can only invite volunteers whose profiles are live.',
  causes: 'You can change your cause any time. Most volunteers start with one and add more later.',
  skills:
    'No formal certificate is needed. If you can teach a friend to do it, it counts as a skill.',
  headline:
    'Good headlines name the activity and the audience, like “College student who helps elders use UPI”.',
  experience: 'Tutoring a neighbour’s child or helping at a school event counts too.',
  education: 'We never ask for marks or ID numbers here.',
  languages:
    'If you can explain things in a local language, say so. It makes you valuable on field projects.',
  bio: 'Short paragraphs read best. Mention what you can do, and when you are free.',
  availability: 'Be realistic. It is better to offer fewer hours and keep every promise.',
  location:
    'We never ask for your Aadhaar number. A photo is optional, and it stays on this device.',
}

function Group({
  legend,
  error,
  errId,
  children,
  hint,
}: {
  legend: string
  error?: string
  errId: string
  children: ReactNode
  hint?: string
}) {
  return (
    <fieldset className="ob-group" aria-describedby={error ? errId : undefined}>
      <legend>{legend}</legend>
      {hint && <p className="ob-hint">{hint}</p>}
      {children}
      <FieldError id={errId}>{error}</FieldError>
    </fieldset>
  )
}

export function StartStep({ goNext }: StepProps) {
  return (
    <div className="ob-start">
      <button type="button" className="ob-option" onClick={goNext}>
        <span className="ob-option-title">Fill it out step by step (about 5 min)</span>
        <span className="ob-option-sub">
          Nine short questions: your cause, skills, languages and availability.
        </span>
      </button>
      <ul className="ob-checklist">
        {[
          'Your cause and what you would like to do',
          'Skills, languages and a short bio',
          'When and how far you can travel',
          'Optional: past volunteering, education and a photo',
        ].map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <Link to="/volunteer/onboarding" className="ob-option">
        <span className="ob-option-title">Let Saathi draft my profile</span>
        <span className="ob-option-sub">
          Tell our AI assistant about yourself in English or Hindi. It drafts your profile and asks
          about anything missing. You check and confirm it.
        </span>
      </Link>
    </div>
  )
}

export function CausesStep({ p, set, errors }: StepProps) {
  return (
    <>
      <Group legend="Your main cause" error={errors.cause} errId="cause-err">
        <div className="ob-cause-grid">
          {CAUSES.map((c) => (
            <button
              key={c}
              type="button"
              className="ob-cause"
              aria-pressed={p.cause === c}
              onClick={() => set({ cause: c as Cause })}
            >
              <strong>{c}</strong>
              <span>{CAUSE_BLURB[c]}</span>
            </button>
          ))}
        </div>
      </Group>
      <Group
        legend={`What would you like to do? Choose up to 3 (${p.activities.length}/3)`}
        errId="act-err"
      >
        <div className="ob-chips">
          {ACTIVITIES.map((a) => (
            <ChipToggle
              key={a}
              on={p.activities.includes(a)}
              disabled={p.activities.length >= 3}
              onClick={() => set({ activities: toggle(p.activities, a) })}
            >
              {a}
            </ChipToggle>
          ))}
        </div>
      </Group>
    </>
  )
}

export function SkillsStep({ p, set, errors }: StepProps) {
  const [custom, setCustom] = useState('')
  const all = [...SKILLS, ...p.skills.filter((s) => !SKILLS.includes(s))]
  function add() {
    const typed = custom.trim()
    if (!typed || p.skills.length >= MAX_SKILLS) return
    const v = SKILLS.find((s) => s.toLowerCase() === typed.toLowerCase()) ?? typed
    if (!p.skills.some((s) => s.toLowerCase() === v.toLowerCase()))
      set({ skills: [...p.skills, v] })
    setCustom('')
  }
  return (
    <>
      <Group
        legend={`Your skills (${p.skills.length}/${MAX_SKILLS})`}
        error={errors.skills}
        errId="skills-err"
      >
        <div className="ob-chips">
          {all.map((s) => (
            <ChipToggle
              key={s}
              on={p.skills.includes(s)}
              disabled={p.skills.length >= MAX_SKILLS}
              onClick={() => set({ skills: toggle(p.skills, s) })}
            >
              {s}
            </ChipToggle>
          ))}
        </div>
      </Group>
      <div className="ob-add-row">
        <TextField
          id="f-custom-skill"
          label="Add another skill"
          required={false}
          value={custom}
          onChange={setCustom}
          onEnter={add}
          maxLength={30}
          placeholder="For example, Cooking"
        />
        <button type="button" className="sv-btn-outline" onClick={add} disabled={!custom.trim()}>
          <Plus size={18} aria-hidden="true" /> Add skill
        </button>
      </div>
    </>
  )
}

const HEADLINE_IDEAS = [
  'Weekend tutor for school children',
  'College student who helps elders with UPI and phones',
  'First-aid trained NSS volunteer',
]
export function HeadlineStep({ p, set, errors }: StepProps) {
  return (
    <>
      <TextField
        id="f-headline"
        label="Headline"
        value={p.headline}
        onChange={(v) => set({ headline: v })}
        error={errors.headline}
        maxLength={80}
        hint="Up to 80 characters."
      />
      <p className="ob-hint">Need an idea? Tap one to start from it.</p>
      <div className="ob-chips">
        {HEADLINE_IDEAS.map((h) => (
          <button key={h} type="button" className="ob-chip" onClick={() => set({ headline: h })}>
            {h}
          </button>
        ))}
      </div>
    </>
  )
}

const uid = () => Math.random().toString(36).slice(2, 10)

function ExperienceModal({
  initial,
  onSave,
  onClose,
}: {
  initial?: PastVolunteering
  onSave: (x: PastVolunteering) => void
  onClose: () => void
}) {
  const [x, setX] = useState<PastVolunteering>(
    initial ?? {
      id: uid(),
      title: '',
      organisation: '',
      place: '',
      from: '',
      to: '',
      current: false,
      summary: '',
    },
  )
  const [e, setE] = useState<Errors>({})
  const set = (patch: Partial<PastVolunteering>) => setX((p) => ({ ...p, ...patch }))
  function save() {
    const er: Errors = {}
    if (!x.title.trim()) er.title = 'Enter your role.'
    if (!x.organisation.trim()) er.organisation = 'Enter the organisation or group.'
    if (!x.from) er.from = 'Choose when you started.'
    if (!x.current && !x.to) er.to = 'Choose when you finished, or tick “I still volunteer here”.'
    else if (!x.current && x.to < x.from) er.to = 'The end date cannot be before the start date.'
    setE(er)
    if (Object.keys(er).length) return
    onSave({
      ...x,
      title: x.title.trim(),
      organisation: x.organisation.trim(),
      place: x.place.trim(),
      summary: x.summary.trim(),
      to: x.current ? '' : x.to,
    })
  }
  return (
    <Modal title={initial ? 'Edit volunteering' : 'Add volunteering'} onClose={onClose}>
      <div className="ob-modal-body">
        <TextField
          id="ex-title"
          label="Your role"
          value={x.title}
          onChange={(v) => set({ title: v })}
          error={e.title}
          maxLength={80}
          placeholder="For example, Class tutor"
        />
        <TextField
          id="ex-org"
          label="Organisation or group"
          value={x.organisation}
          onChange={(v) => set({ organisation: v })}
          error={e.organisation}
          maxLength={80}
        />
        <TextField
          id="ex-place"
          label="Place"
          required={false}
          value={x.place}
          onChange={(v) => set({ place: v })}
        />
        <div className="ob-row2">
          <TextField
            id="ex-from"
            label="Started"
            type="month"
            value={x.from}
            onChange={(v) => set({ from: v })}
            error={e.from}
          />
          {!x.current && (
            <TextField
              id="ex-to"
              label="Finished"
              type="month"
              value={x.to}
              onChange={(v) => set({ to: v })}
              error={e.to}
            />
          )}
        </div>
        <Check_ id="ex-current" checked={x.current} onChange={(v) => set({ current: v })}>
          I still volunteer here
        </Check_>
        <TextArea
          id="ex-summary"
          label="What did you do?"
          required={false}
          rows={3}
          maxLength={300}
          value={x.summary}
          onChange={(v) => set({ summary: v })}
        />
      </div>
      <div className="ob-modal-foot">
        <button type="button" className="sv-btn-outline" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="sv-btn" onClick={save}>
          Save
        </button>
      </div>
    </Modal>
  )
}

function Entry({
  title,
  meta,
  body,
  onEdit,
  onDelete,
  label,
}: {
  title: string
  meta: string
  body?: string
  onEdit: () => void
  onDelete: () => void
  label: string
}) {
  return (
    <li className="ob-entry">
      <div>
        <h3>{title}</h3>
        <p className="ob-meta">{meta}</p>
        {body && <p className="ob-entry-body">{body}</p>}
      </div>
      <div className="ob-entry-actions">
        <button type="button" className="ob-icon-btn" aria-label={`Edit ${label}`} onClick={onEdit}>
          <Pencil size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ob-icon-btn"
          aria-label={`Delete ${label}`}
          onClick={onDelete}
        >
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

export const expMeta = (x: PastVolunteering) =>
  `${x.organisation}${x.place ? `, ${x.place}` : ''} · ${monthYear(x.from)} to ${x.current ? 'present' : monthYear(x.to)}`

export function ExperienceStep({ p, set }: StepProps) {
  const [editing, setEditing] = useState<PastVolunteering | 'new' | null>(null)
  function save(x: PastVolunteering) {
    set({
      experience: p.experience.some((y) => y.id === x.id)
        ? p.experience.map((y) => (y.id === x.id ? x : y))
        : [...p.experience, x],
    })
    setEditing(null)
  }
  return (
    <>
      {p.experience.length > 0 && (
        <ul className="ob-entries">
          {p.experience.map((x) => (
            <Entry
              key={x.id}
              title={x.title}
              meta={expMeta(x)}
              body={x.summary}
              label={x.title}
              onEdit={() => setEditing(x)}
              onDelete={() => set({ experience: p.experience.filter((y) => y.id !== x.id) })}
            />
          ))}
        </ul>
      )}
      <button type="button" className="sv-btn-outline" onClick={() => setEditing('new')}>
        <Plus size={18} aria-hidden="true" /> Add volunteering
      </button>
      {editing && (
        <ExperienceModal
          initial={editing === 'new' ? undefined : editing}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

const YEARS = Array.from({ length: 27 }, (_, i) => String(2010 + i))
function EducationModal({
  initial,
  onSave,
  onClose,
}: {
  initial?: EducationEntry
  onSave: (x: EducationEntry) => void
  onClose: () => void
}) {
  const [x, setX] = useState<EducationEntry>(
    initial ?? { id: uid(), school: '', level: '', field: '', from: '', to: '' },
  )
  const [e, setE] = useState<Errors>({})
  const set = (patch: Partial<EducationEntry>) => setX((p) => ({ ...p, ...patch }))
  function save() {
    const er: Errors = {}
    if (!x.school.trim()) er.school = 'Enter your school or college.'
    if (!x.level) er.level = 'Choose a level.'
    if (!x.from) er.from = 'Choose a start year.'
    if (!x.to) er.to = 'Choose an end year (or expected year).'
    else if (x.to < x.from) er.to = 'The end year cannot be before the start year.'
    setE(er)
    if (Object.keys(er).length) return
    onSave({ ...x, school: x.school.trim(), field: x.field.trim() })
  }
  return (
    <Modal title={initial ? 'Edit education' : 'Add education'} onClose={onClose}>
      <div className="ob-modal-body">
        <TextField
          id="ed-school"
          label="School or college"
          value={x.school}
          onChange={(v) => set({ school: v })}
          error={e.school}
          maxLength={80}
        />
        <SelectField
          id="ed-level"
          label="Level"
          value={x.level}
          onChange={(v) => set({ level: v })}
          options={EDU_LEVELS}
          placeholder="Choose a level"
          error={e.level}
        />
        <TextField
          id="ed-field"
          label="Subject or stream"
          required={false}
          value={x.field}
          onChange={(v) => set({ field: v })}
        />
        <div className="ob-row2">
          <SelectField
            id="ed-from"
            label="From year"
            value={x.from}
            onChange={(v) => set({ from: v })}
            options={YEARS}
            placeholder="Year"
            error={e.from}
          />
          <SelectField
            id="ed-to"
            label="To year (or expected)"
            value={x.to}
            onChange={(v) => set({ to: v })}
            options={YEARS}
            placeholder="Year"
            error={e.to}
          />
        </div>
      </div>
      <div className="ob-modal-foot">
        <button type="button" className="sv-btn-outline" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="sv-btn" onClick={save}>
          Save
        </button>
      </div>
    </Modal>
  )
}

export const eduMeta = (x: EducationEntry) =>
  `${x.level}${x.field ? `, ${x.field}` : ''} · ${x.from} to ${x.to}`

export function EducationStep({ p, set }: StepProps) {
  const [editing, setEditing] = useState<EducationEntry | 'new' | null>(null)
  function save(x: EducationEntry) {
    set({
      education: p.education.some((y) => y.id === x.id)
        ? p.education.map((y) => (y.id === x.id ? x : y))
        : [...p.education, x],
    })
    setEditing(null)
  }
  return (
    <>
      {p.education.length > 0 && (
        <ul className="ob-entries">
          {p.education.map((x) => (
            <Entry
              key={x.id}
              title={x.school}
              meta={eduMeta(x)}
              label={x.school}
              onEdit={() => setEditing(x)}
              onDelete={() => set({ education: p.education.filter((y) => y.id !== x.id) })}
            />
          ))}
        </ul>
      )}
      <button type="button" className="sv-btn-outline" onClick={() => setEditing('new')}>
        <Plus size={18} aria-hidden="true" /> Add education
      </button>
      {editing && (
        <EducationModal
          initial={editing === 'new' ? undefined : editing}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

export function LanguagesStep({ p, set, errors }: StepProps) {
  const left = LANGUAGES.filter((l) => !p.languages.some((x) => x.name === l))
  const [pick, setPick] = useState('')
  return (
    <>
      <FieldError id="languages-err">{errors.languages}</FieldError>
      <ul className="ob-langs">
        {p.languages.map((l) => (
          <li key={l.name} className="ob-lang">
            <SelectField
              id={`lang-${l.name}`}
              label={`${l.name} level`}
              value={l.level}
              options={LEVELS}
              onChange={(v) =>
                set({
                  languages: p.languages.map((x) => (x.name === l.name ? { ...x, level: v } : x)),
                })
              }
            />
            <button
              type="button"
              className="ob-icon-btn"
              aria-label={`Remove ${l.name}`}
              onClick={() => set({ languages: p.languages.filter((x) => x.name !== l.name) })}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {left.length > 0 && (
        <div className="ob-add-row">
          <SelectField
            id="f-lang-add"
            label="Add a language"
            value={pick}
            onChange={setPick}
            options={left}
            placeholder="Choose a language"
            required={false}
          />
          <button
            type="button"
            className="sv-btn-outline"
            disabled={!pick}
            onClick={() => {
              set({ languages: [...p.languages, { name: pick, level: 'Conversational' }] })
              setPick('')
            }}
          >
            <Plus size={18} aria-hidden="true" /> Add language
          </button>
        </div>
      )}
    </>
  )
}

export function BioStep({ p, set, errors }: StepProps) {
  const n = p.bio.trim().length
  return (
    <TextArea
      id="f-bio"
      label="Your bio"
      rows={9}
      maxLength={1000}
      value={p.bio}
      onChange={(v) => set({ bio: v })}
      error={errors.bio}
      hint={n < 100 ? `At least ${100 - n} more characters` : `${n} / 1000 characters`}
    />
  )
}

export function BioExample({ name, headline }: { name: string; headline: string }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <aside className="ob-example" aria-label="Example volunteer profile">
      <button
        type="button"
        className="ob-example-toggle sv-link"
        aria-expanded={expanded}
        aria-controls="bio-example-content"
        onClick={() => setExpanded(!expanded)}
      >
        See an example bio
      </button>
      <div id="bio-example-content" className="ob-example-content" data-expanded={expanded}>
      <p className="ob-example-tag">Example profile</p>
      <Avatar name="Meera K" size={84} />
      <h2>Meera K.</h2>
      <p className="ob-meta">Barabanki, UP · Hindi, English</p>
      <p>
        I am a second-year student who loves helping children enjoy maths. For two years I have
        taught Class 6 to 8 on weekends at my neighbourhood centre, and I also help elders use UPI
        safely.
      </p>
      <ul>
        <li>Patient teacher, comfortable in Hindi and Awadhi</li>
        <li>Free on Sundays and most evenings</li>
        <li>Happy to travel up to 10 km</li>
      </ul>
      <p className="ob-example-foot">
        Yours will appear as <strong>{name || 'your name'}</strong>
        {headline ? `: ${headline}` : ''}.
      </p>
      </div>
    </aside>
  )
}

export function AvailabilityStep({ p, set, errors }: StepProps) {
  return (
    <>
      <Group legend="Which days are you usually free?" error={errors.weekdays} errId="weekdays-err">
        <div className="ob-chips">
          {WEEKDAYS.map((d) => (
            <ChipToggle
              key={d}
              on={p.weekdays.includes(d)}
              onClick={() => set({ weekdays: toggle(p.weekdays, d) })}
            >
              {d}
            </ChipToggle>
          ))}
        </div>
      </Group>
      <Group legend="What time of day suits you?" error={errors.timeSlots} errId="slots-err">
        <div className="ob-chips">
          {TIME_SLOTS.map((t) => (
            <ChipToggle
              key={t}
              on={p.timeSlots.includes(t)}
              onClick={() => set({ timeSlots: toggle(p.timeSlots, t) })}
            >
              {t}
            </ChipToggle>
          ))}
        </div>
      </Group>
      <div className="ob-row2">
        <SelectField
          id="f-hours"
          label="Hours you can give each week"
          value={String(p.hoursPerWeek)}
          onChange={(v) => set({ hoursPerWeek: Number(v) })}
          options={HOURS_OPTIONS.map((h) => ({ value: String(h.value), label: h.label }))}
        />
        <SelectField
          id="f-travel"
          label="How far can you travel?"
          value={String(p.travelKm)}
          onChange={(v) => set({ travelKm: Number(v) })}
          options={TRAVEL_OPTIONS.map((k) => ({ value: String(k), label: `Up to ${k} km` }))}
        />
      </div>
      <Group legend="Where do you want to volunteer?" errId="mode-err">
        <div className="ob-radios">
          {(
            [
              ['on-site', 'On-site', 'In person, near you'],
              ['online', 'Online', 'From home, on your phone or laptop'],
              ['either', 'Either', 'Show me both'],
            ] as const
          ).map(([v, t, s]) => (
            <label key={v} className="ob-radio">
              <input
                className="ob-radio-input"
                type="radio"
                name="mode"
                value={v}
                checked={p.mode === v}
                onChange={() => set({ mode: v })}
              />
              <span>
                <strong>{t}</strong>
                <span>{s}</span>
              </span>
            </label>
          ))}
        </div>
      </Group>
    </>
  )
}

function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onerror = () => reject(new Error('read'))
    r.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('image'))
      img.onload = () => {
        try {
          const side = 256
          const c = document.createElement('canvas')
          c.width = c.height = side
          const ctx = c.getContext('2d')!
          const s = Math.min(img.width, img.height)
          ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, side, side)
          resolve(c.toDataURL('image/jpeg', 0.85))
        } catch {
          reject(new Error('image'))
        }
      }
      img.src = String(r.result)
    }
    r.readAsDataURL(file)
  })
}

export function LocationStep({ p, set, errors, name }: StepProps) {
  const file = useRef<HTMLInputElement>(null)
  const [photoErr, setPhotoErr] = useState('')
  const age = Number(p.age)
  async function pick(f?: File) {
    if (!f) return
    if (!f.type.startsWith('image/')) return setPhotoErr('Choose an image file (JPG or PNG).')
    if (f.size > 8_000_000) return setPhotoErr('That photo is too large. Choose one under 8 MB.')
    try {
      set({ photo: await readPhoto(f) })
      setPhotoErr('')
    } catch {
      setPhotoErr('We could not read that photo. Try another one.')
    }
  }
  return (
    <>
      <div className="ob-photo">
        <Avatar name={name} photo={p.photo} size={96} />
        <div>
          <p className="ob-label-strong">
            Profile photo <span className="ob-optional">(optional)</span>
          </p>
          <p className="ob-hint">Stays on this device. Without one, we show your initials.</p>
          <input
            ref={file}
            id="f-photo"
            type="file"
            accept="image/*"
            className="ob-visually-hidden"
            aria-label="Upload a profile photo"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
          <div className="ob-photo-actions">
            <button type="button" className="sv-btn-outline" onClick={() => file.current?.click()}>
              {p.photo ? (
                <Camera size={18} aria-hidden="true" />
              ) : (
                <Upload size={18} aria-hidden="true" />
              )}{' '}
              {p.photo ? 'Change photo' : 'Upload a photo'}
            </button>
            {p.photo && (
              <button type="button" className="ob-text-btn" onClick={() => set({ photo: '' })}>
                Remove photo
              </button>
            )}
          </div>
          <FieldError id="photo-err">{photoErr}</FieldError>
        </div>
      </div>
      <div className="ob-row2">
        <TextField
          id="f-age"
          label="Your age"
          value={p.age}
          onChange={(v) => set({ age: v.replace(/\D/g, '').slice(0, 2) })}
          error={errors.age}
          inputMode="numeric"
          hint="SevaSetu is for ages 16 to 29."
        />
        <SelectField
          id="f-gender"
          label="Gender"
          required={false}
          value={p.gender}
          onChange={(v) => set({ gender: v as ProfileDraft['gender'] })}
          options={[
            { value: 'other', label: 'Prefer not to say' },
            { value: 'woman', label: 'Woman' },
            { value: 'man', label: 'Man' },
          ]}
        />
      </div>
      {Number.isInteger(age) && age >= 16 && age < 18 && (
        <div className="ob-guardian">
          <Check_
            id="f-guardian"
            checked={p.guardianConsent}
            onChange={(v) => set({ guardianConsent: v })}
            error={errors.guardian}
          >
            My parent or guardian knows I am volunteering and agrees. They can be contacted by the
            organiser if needed.
          </Check_>
          <p className="ob-hint">Volunteers under 18 are matched only with youth-safe projects.</p>
        </div>
      )}
      <div className="ob-row2">
        <SelectField
          id="f-district"
          label="District"
          value={p.district}
          onChange={(v) => set({ district: v })}
          options={UP_DISTRICTS}
          placeholder="Choose your district"
          error={errors.district}
        />
        <TextField
          id="f-locality"
          label="Area, town or village"
          value={p.locality}
          onChange={(v) => set({ locality: v })}
          error={errors.locality}
          maxLength={60}
          autoComplete="address-level3"
        />
      </div>
      <TextField
        id="f-phone"
        label="Mobile number"
        required={false}
        value={p.phone}
        onChange={(v) => set({ phone: cleanPhone(v) })}
        error={errors.phone}
        inputMode="tel"
        autoComplete="tel-national"
        hint="Only shared with organisers whose projects you join."
      />
    </>
  )
}

export const STEP_COMPONENTS: Record<StepSlug, (p: StepProps) => ReactNode> = {
  start: StartStep,
  causes: CausesStep,
  skills: SkillsStep,
  headline: HeadlineStep,
  experience: ExperienceStep,
  education: EducationStep,
  languages: LanguagesStep,
  bio: BioStep,
  availability: AvailabilityStep,
  location: LocationStep,
}
