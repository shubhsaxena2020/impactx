import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AgentPane } from '../components/agent-pane'
import { ArrowLink, Button, Field, PageTitle, Pill } from '../components/shared'
import { useAgentContext, Decisions } from './organisation'
import { useCommunity } from './store'
import { scoreProjects } from './engine'
import type { ProjectMatch } from './engine'
import { applyForShift } from './actions'
import { CAUSES, LANGUAGES, SKILLS } from './seed'
import type { Volunteer } from './types'
import { volunteerIndex } from './active'
export function useVolunteer() {
  const { state } = useCommunity()
  return state.volunteers[volunteerIndex(state)]
}
export function Apply({
  projectId,
  roleId,
  shiftId,
}: {
  projectId: string
  roleId: string
  shiftId: string
}) {
  const { state, update } = useCommunity()
  const v = useVolunteer()
  const existing = state.assignments.find(
    (a) =>
      a.projectId === projectId &&
      a.volunteerId === v.id &&
      a.shiftId === shiftId &&
      a.status !== 'declined',
  )
  return (
    <Button
      disabled={!!existing}
      onClick={() => {
        try {
          update((s) => applyForShift(s, projectId, v.id, roleId, shiftId))
          toast.success('Application sent. The organisation must confirm.')
        } catch (e) {
          toast.error((e as Error).message)
        }
      }}
    >
      {existing
        ? existing.status === 'accepted'
          ? 'Confirmed'
          : existing.status === 'invited'
            ? 'Invited — respond in dashboard'
            : 'Application pending'
        : 'Apply for this shift'}
    </Button>
  )
}
export function VolunteerMatch() {
  const { state, update } = useCommunity()
  const v = useVolunteer()
  const context = useAgentContext()
  const [matches, setMatches] = useState<ProjectMatch[]>([])
  const [profile, setProfile] = useState(v)
  const [ran, setRan] = useState(false)
  return (
    <>
      <PageTitle
        eyebrow="VOLUNTEER · MATCH AGENT"
        title="Find my project"
        description="Tell us your skills, location and free time. Every recommendation includes tool evidence."
      />
      <AgentPane
        agent="match"
        context={context}
        greeting={`Hi ${v.name.split(' ')[0]}. Your saved profile is in ${v.district}, with a ${v.travelKm} km travel radius. Tell me what you would like to do and when. I will update only what you mention.`}
        example="I'm in Lucknow near Aminabad, I can help with digital literacy and teaching in Hindi or Awadhi on Sunday mornings, within 30 km."
        onResult={(r) => {
          setMatches(r.data.matches ?? [])
          setProfile(r.data.profile ?? v)
          setRan(true)
        }}
      />
      <details className="form-fallback">
        <summary>Prefer a form?</summary>
        <ProfileForm value={profile} onChange={setProfile} />
        <Button
          onClick={() => {
            setMatches(scoreProjects(profile, state.projects).slice(0, 3))
            setRan(true)
          }}
        >
          Find eligible projects
        </Button>
      </details>
      {ran && (
        <>
          <div className="row between wrap">
            <h2>Top matches for your current profile</h2>
            <Button
              variant="outline"
              onClick={() => {
                update((s) => {
                  const row = s.volunteers.find((x) => x.id === v.id)!
                  Object.assign(row, profile, {
                    id: row.id,
                    verified: row.verified,
                    maskedId: row.maskedId,
                    collegeId: row.collegeId,
                    confirmedHours: row.confirmedHours,
                  })
                })
                toast.success('Volunteer preferences saved')
              }}
            >
              Save profile preferences
            </Button>
          </div>
          <p className="small muted">
            Skills /30 · language /15 · distance /20 · availability /25 · cause /10. Distances use
            approximate district centres. Save profile changes before applying.
          </p>
          <div className="grid three">
            {matches.map((m) => {
              const p = state.projects.find((p) => p.id === m.projectId)
              if (!p) return null
              return (
                <section className="panel project-card" key={m.projectId}>
                  <Pill good>{m.score}/100 match</Pill>
                  <h3>
                    <Link to={`/projects/${p.id}`}>{p.title}</Link>
                  </h3>
                  <p>{m.reason}</p>
                  <p className="small muted">
                    Source: {p.id} · role {m.roleId}
                  </p>
                  <div className="score-bars">
                    {Object.entries(m.breakdown).map(([k, n]) => (
                      <div key={k}>
                        <span>{k}</span>
                        <strong>{n}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="small">
                    Shifts:{' '}
                    {m.shiftIds.map((id) => p.shifts.find((s) => s.id === id)?.date).join(', ')}
                  </p>
                  <Apply projectId={p.id} roleId={m.roleId} shiftId={m.shiftIds[0]} />
                </section>
              )
            })}
          </div>
          {!matches.length && (
            <Decisions
              items={[
                'No eligible project matches your current skills, age rules, travel radius and available dates. Update your preferences or ask the agent to try online opportunities.',
              ]}
            />
          )}
        </>
      )}
    </>
  )
}
export function ProfileForm({
  value: v,
  onChange,
}: {
  value: Volunteer
  onChange: (v: Volunteer) => void
}) {
  const edit = (key: keyof Volunteer, value: unknown) => onChange({ ...v, [key]: value })
  return (
    <div className="grid two profile-form">
      <Field label="Name">
        <input value={v.name} onChange={(e) => edit('name', e.target.value)} />
      </Field>
      <Field label="Age">
        <input
          type="number"
          min="16"
          max="29"
          value={v.age}
          onChange={(e) => edit('age', Math.max(16, Math.min(29, Number(e.target.value))))}
        />
      </Field>
      <Field label="District">
        <input value={v.district} onChange={(e) => edit('district', e.target.value)} />
      </Field>
      <Field label="Locality">
        <input value={v.locality} onChange={(e) => edit('locality', e.target.value)} />
      </Field>
      <Field label="Travel radius (km)">
        <input
          type="number"
          min="0"
          max="500"
          value={v.travelKm}
          onChange={(e) => edit('travelKm', Math.max(0, Math.min(500, Number(e.target.value))))}
        />
      </Field>
      <Field label="Gender (for organiser-marked roles)">
        <select value={v.gender} onChange={(e) => edit('gender', e.target.value)}>
          <option value="woman">Woman</option>
          <option value="man">Man</option>
          <option value="other">Other</option>
        </select>
      </Field>
      <Field label="Project mode preference">
        <select
          value={v.preferredMode ?? ''}
          onChange={(e) => edit('preferredMode', e.target.value || undefined)}
        >
          <option value="">Any mode</option>
          <option value="online">Online only</option>
          <option value="on-site">On-site only</option>
        </select>
      </Field>
      <Field label={`Skills (comma separated: ${SKILLS.slice(0, 4).join(', ')})`}>
        <input
          value={v.skills.join(', ')}
          onChange={(e) =>
            edit(
              'skills',
              e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            )
          }
        />
      </Field>
      <Field label={`Languages (${LANGUAGES.join(', ')})`}>
        <input
          value={v.languages.join(', ')}
          onChange={(e) =>
            edit(
              'languages',
              e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            )
          }
        />
      </Field>
      <Field label="Available dates (YYYY-MM-DD, comma separated)">
        <input
          value={v.availability.join(', ')}
          onChange={(e) =>
            edit(
              'availability',
              e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)),
            )
          }
        />
      </Field>
      <Field label="Preferred cause">
        <select value={v.causes[0]} onChange={(e) => edit('causes', [e.target.value])}>
          {CAUSES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      {v.age < 18 && (
        <label className="row small">
          <input
            type="checkbox"
            checked={v.guardianConsent}
            onChange={(e) => edit('guardianConsent', e.target.checked)}
          />{' '}
          Guardian consent recorded (demo)
        </label>
      )}
    </div>
  )
}
export function VolunteerOnboarding() {
  const { update } = useCommunity()
  const v = useVolunteer()
  const context = useAgentContext()
  const [draft, setDraft] = useState(v)
  const [id, setId] = useState(false),
    [college, setCollege] = useState(false)
  return (
    <>
      <PageTitle
        eyebrow="VOLUNTEER · ONBOARDING AGENT"
        title="Start your service profile"
        description="Paste a short introduction. You review the profile, then complete simulated verification."
      />
      <AgentPane
        agent="onboarding"
        context={context}
        greeting="Tell me your age, district, skills, languages and free dates. I will draft an editable volunteer profile."
        example="I'm 20, in Lucknow. I speak Hindi and Awadhi, can teach and help with digital literacy, and I'm free on Sundays."
        onResult={(r) => {
          if (r.data.profile) setDraft(r.data.profile)
        }}
      />
      <section className="panel">
        <h2>AI draft, you confirm</h2>
        <p className="muted">
          Profile fields inferred from your intro have medium confidence. Review every field. ID
          remains masked: {v.maskedId}.
        </p>
        <ProfileForm value={draft} onChange={setDraft} />
        <label className="row small">
          <input type="checkbox" checked={id} onChange={(e) => setId(e.target.checked)} /> ID
          reviewed by demo verifier (simulated)
        </label>
        <label className="row small">
          <input type="checkbox" checked={college} onChange={(e) => setCollege(e.target.checked)} />{' '}
          College ID reviewed by demo verifier (simulated)
        </label>
        <Button
          disabled={
            !id ||
            !college ||
            !draft.name.trim() ||
            !draft.skills.length ||
            !draft.languages.length ||
            !draft.availability.length ||
            (draft.age < 18 && !draft.guardianConsent)
          }
          onClick={() => {
            update((s) => {
              const index = s.volunteers.findIndex((x) => x.id === v.id)
              s.volunteers[index] = {
                ...draft,
                id: v.id,
                verified: true,
                collegeId: true,
                maskedId: v.maskedId,
                confirmedHours: v.confirmedHours,
                profileLive: true,
              }
            })
            toast.success('Demo verification complete; profile saved')
          }}
        >
          Confirm profile and demo verification
        </Button>
      </section>
      <ArrowLink to="/volunteer/match">Find a project</ArrowLink>
    </>
  )
}
