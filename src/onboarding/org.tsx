import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { motion } from 'motion/react'
import { MapPin, Pencil } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CAUSES } from '../community/seed'
import type { Cause, OrgDraft } from '../community/types'
import { CAUSE_BLURB, ORG_KINDS, UP_DISTRICTS, cleanPhone } from './data'
import { useOnboarding } from './store'
import { StepShell } from './wizard'
import { FieldError, SelectField, TextArea, TextField } from './ui'

const SLUGS = ['details', 'causes', 'contact', 'review'] as const
type Slug = (typeof SLUGS)[number]
const HEAD: Record<Slug, { h: string; sub: string; next: string }> = {
  details: {
    h: 'Tell us about your organisation',
    sub: 'Volunteers see this before they apply, so keep it clear and honest.',
    next: 'choose your causes',
  },
  causes: {
    h: 'Which causes do you work on?',
    sub: 'Pick up to three. We use these to suggest volunteers for your projects.',
    next: 'add a contact person',
  },
  contact: {
    h: 'Who should volunteers hear from?',
    sub: 'This person confirms shifts and certificates. Their mobile number is shown only to accepted volunteers.',
    next: 'review your organisation',
  },
  review: {
    h: 'Review your organisation',
    sub: 'Check the details. You can edit everything later from your dashboard.',
    next: '',
  },
}
const TIPS: Record<Slug, string> = {
  details:
    'Youth clubs, NSS units, resident groups and small NGOs are all welcome. You do not need to be registered to start.',
  causes: 'Organisations with a clear focus get more relevant volunteers.',
  contact: 'Use a person who can answer the phone on project days.',
  review: 'Next, you can post your first project in under two minutes.',
}

function validate(slug: Slug, o: OrgDraft) {
  const e: Record<string, string> = {}
  if (slug === 'details') {
    if (!o.name.trim()) e.name = 'Enter your organisation’s name.'
    if (!o.kind) e.kind = 'Choose the kind of organisation.'
    if (!o.district) e.district = 'Choose your district.'
    if (o.about.trim().length < 40)
      e.about = `Write at least 40 characters about your work (${40 - o.about.trim().length} more).`
    if (o.website.trim() && !/^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/i.test(o.website.trim()))
      e.website = 'Enter a web address like example.org, or leave it empty.'
  }
  if (slug === 'causes' && !o.causes.length) e.causes = 'Choose at least one cause.'
  if (slug === 'contact') {
    if (!o.contactName.trim()) e.contactName = 'Enter the contact person’s name.'
    if (!o.contactRole.trim()) e.contactRole = 'Enter their role, for example “Coordinator”.'
    if (o.contactPhone.trim() && !/^[6-9]\d{9}$/.test(o.contactPhone.trim()))
      e.contactPhone = 'Enter a 10-digit mobile number, or leave it empty.'
  }
  return e
}

function OrgStep({ slug }: { slug: Slug }) {
  const ob = useOnboarding()
  const navigate = useNavigate()
  const o = ob.org
  const [show, setShow] = useState(false)
  const idx = SLUGS.indexOf(slug)
  const e = show ? validate(slug, o) : {}
  const h = HEAD[slug]
  const set = ob.setOrg
  const created = useRef(false)
  function next() {
    if (slug === 'review') {
      if (created.current) return
      for (const s of SLUGS.slice(0, 3)) {
        if (Object.keys(validate(s, o)).length) {
          toast.error(`Please finish “${HEAD[s].h}” first.`)
          navigate(`/org/setup/${s}`)
          return
        }
      }
      created.current = true
      ob.update((s) => {
        const rec = s.organisations.find((x) => x.id === s.onboarding?.orgId)
        if (!rec) return
        Object.assign(rec, {
          name: o.name.trim(),
          kind: o.kind,
          district: o.district,
          about: o.about.trim(),
          website: o.website.trim(),
          causes: o.causes,
          contactName: o.contactName.trim(),
          contactRole: o.contactRole.trim(),
          contactPhone: o.contactPhone.trim(),
        })
      })
      toast.success('Organisation created')
      navigate('/org/dashboard')
      return
    }
    if (Object.keys(validate(slug, o)).length) {
      setShow(true)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[aria-invalid="true"], .ob-error')?.focus(),
      )
      return
    }
    navigate(`/org/setup/${SLUGS[idx + 1]}`)
  }
  const edit = (s: Slug, label: string) => (
    <Link to={`/org/setup/${s}`} className="ob-edit" aria-label={`Edit ${label}`}>
      <Pencil size={18} aria-hidden="true" />
    </Link>
  )
  return (
    <StepShell
      stepKey={slug}
      title="Set up your organisation"
      counter={`${idx + 1}/4`}
      bar={{ value: idx + 1, max: 4 }}
      back={idx > 0 ? `/org/setup/${SLUGS[idx - 1]}` : undefined}
      nextLabel={slug === 'review' ? 'Create my organisation' : `Next, ${h.next}`}
      onNext={next}
      aside={
        <aside className="ob-tip" aria-label="Tip">
          <p className="ob-tip-tag">SevaSetu tip</p>
          <p className="ob-tip-text">{TIPS[slug]}</p>
        </aside>
      }
    >
      <h1 className="ob-h1" tabIndex={-1}>
        {h.h}
      </h1>
      <p className="ob-lead">{h.sub}</p>
      {slug === 'details' && (
        <>
          <TextField
            id="o-name"
            label="Organisation name"
            value={o.name}
            onChange={(v) => set({ name: v })}
            error={e.name}
          />
          <div className="ob-row2">
            <SelectField
              id="o-kind"
              label="Kind of organisation"
              value={o.kind}
              onChange={(v) => set({ kind: v })}
              options={ORG_KINDS}
              placeholder="Choose one"
              error={e.kind}
            />
            <SelectField
              id="o-district"
              label="District"
              value={o.district}
              onChange={(v) => set({ district: v })}
              options={UP_DISTRICTS}
              placeholder="Choose your district"
              error={e.district}
            />
          </div>
          <TextArea
            id="o-about"
            label="What does your organisation do?"
            rows={5}
            maxLength={600}
            value={o.about}
            onChange={(v) => set({ about: v })}
            error={e.about}
            hint={`${o.about.trim().length} / 600 characters`}
          />
          <TextField
            id="o-website"
            label="Website"
            required={false}
            value={o.website}
            onChange={(v) => set({ website: v })}
            error={e.website}
            inputMode="url"
            placeholder="example.org"
          />
        </>
      )}
      {slug === 'causes' && (
        <fieldset className="ob-group">
          <legend>Your causes ({o.causes.length}/3)</legend>
          <div className="ob-cause-grid">
            {CAUSES.map((c) => (
              <button
                key={c}
                type="button"
                className="ob-cause"
                aria-pressed={o.causes.includes(c)}
                disabled={!o.causes.includes(c) && o.causes.length >= 3}
                onClick={() =>
                  set({
                    causes: o.causes.includes(c)
                      ? o.causes.filter((x) => x !== c)
                      : [...o.causes, c as Cause],
                  })
                }
              >
                <strong>{c}</strong>
                <span>{CAUSE_BLURB[c]}</span>
              </button>
            ))}
          </div>
          <FieldError id="o-causes-err">{e.causes}</FieldError>
        </fieldset>
      )}
      {slug === 'contact' && (
        <>
          <TextField
            id="o-cname"
            label="Contact person"
            value={o.contactName}
            onChange={(v) => set({ contactName: v })}
            error={e.contactName}
            autoComplete="name"
          />
          <TextField
            id="o-crole"
            label="Their role"
            value={o.contactRole}
            onChange={(v) => set({ contactRole: v })}
            error={e.contactRole}
            placeholder="For example, Project coordinator"
          />
          <TextField
            id="o-cphone"
            label="Mobile number"
            required={false}
            value={o.contactPhone}
            onChange={(v) => set({ contactPhone: cleanPhone(v) })}
            error={e.contactPhone}
            inputMode="tel"
          />
        </>
      )}
      {slug === 'review' && (
        <motion.div className="ob-review-list" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>{o.name || 'Your organisation'}</h2>
              {edit('details', 'organisation details')}
            </div>
            <p className="ob-meta">
              <MapPin size={16} aria-hidden="true" /> {o.district || 'District not set'} ·{' '}
              {o.kind || 'Kind not set'}
            </p>
            <p className="ob-bio">{o.about}</p>
            {o.website && <p className="ob-meta">{o.website}</p>}
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Causes</h2>
              {edit('causes', 'causes')}
            </div>
            <div className="ob-chips">
              {o.causes.map((c) => (
                <span key={c} className="ob-chip ob-chip-static">
                  {c}
                </span>
              ))}
            </div>
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Contact person</h2>
              {edit('contact', 'contact person')}
            </div>
            <p>
              <strong>{o.contactName}</strong> <span className="ob-meta">{o.contactRole}</span>
            </p>
            {o.contactPhone && <p className="ob-meta">{o.contactPhone}</p>}
          </section>
        </motion.div>
      )}
    </StepShell>
  )
}

export function OrgSetupRoute() {
  const { step } = useParams()
  const { state, orgRecord } = useOnboarding()
  if (state.account !== 'org') return <Navigate to="/signup" replace />
  // Demo organisations were not created through sign-up, so there is nothing to set up.
  if (!orgRecord) return <Navigate to="/org/dashboard" replace />
  const slug = SLUGS.find((s) => s === step)
  return slug ? <OrgStep slug={slug} /> : <Navigate to="/org/setup/details" replace />
}
