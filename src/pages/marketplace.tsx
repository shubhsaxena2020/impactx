import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  Search,
  SlidersHorizontal,
  MapPin,
  Star,
  BadgeCheck,
  Globe,
  Calendar,
  ArrowRight,
  HeartHandshake,
} from 'lucide-react'
import { api, LANGUAGES, SLOTS, SUBJECTS } from '@/api'
import type { GuideFilters } from '@/api'
import { useApp, useQuery } from '@/store'
import {
  ArrowLink,
  Avatar,
  Button,
  Empty,
  ErrorState,
  Field,
  GuideCard,
  Loading,
  PageTitle,
  Panel,
  Pill,
} from '@/components/shared'
export function Marketplace() {
  const [params] = useSearchParams()
  const [filters, setFilters] = useState<GuideFilters>({
    search: params.get('search') ?? '',
    maxPrice: 1000,
  })
  const [open, setOpen] = useState(false)
  const query = useQuery(() => api.guides(filters), [JSON.stringify(filters)])
  const change = (key: keyof GuideFilters, value: string | number) =>
    setFilters((f) => ({ ...f, [key]: value }))
  return (
    <div className="container marketplace">
      <PageTitle
        eyebrow="GOOD PEOPLE. GREAT GUIDANCE."
        title="Find your kind of guide."
        description="People who’ve been there. Ready to help you get there."
      />
      <div className="search-bar">
        <Search size={21} />
        <input
          aria-label="Search guides"
          value={filters.search}
          onChange={(e) => change('search', e.target.value)}
          placeholder="Try Python, career advice, or a guide’s name…"
        />
        <Button variant="outline" onClick={() => setOpen(!open)} aria-expanded={open}>
          <SlidersHorizontal size={16} />
          Filters
        </Button>
      </div>
      <div className="market-layout">
        <aside className={`filter-panel panel ${open ? 'filters-open' : ''}`}>
          <div className="row between">
            <h3>Make it a good fit</h3>
            <button
              className="text-link small"
              onClick={() => setFilters({ search: '', maxPrice: 1000 })}
            >
              Reset
            </button>
          </div>
          <Field label="Subject">
            <select
              value={filters.subject ?? ''}
              onChange={(e) => change('subject', e.target.value)}
            >
              <option value="">All subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Language">
            <select
              value={filters.language ?? ''}
              onChange={(e) => change('language', e.target.value)}
            >
              <option value="">Any language</option>
              {LANGUAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Pricing">
            <select
              value={filters.pricing ?? ''}
              onChange={(e) => change('pricing', e.target.value)}
            >
              <option value="">Free & paid</option>
              <option value="free">Free sessions</option>
              <option value="paid">Paid sessions</option>
            </select>
          </Field>
          <Field label={`Up to Rs ${filters.maxPrice} / session`}>
            <input
              type="range"
              min="0"
              max="1000"
              step="50"
              value={filters.maxPrice}
              onChange={(e) => change('maxPrice', Number(e.target.value))}
            />
          </Field>
          <Field label="Minimum rating">
            <select
              value={filters.minRating ?? 0}
              onChange={(e) => change('minRating', Number(e.target.value))}
            >
              <option value="0">Any rating</option>
              <option value="4.5">4.5 and above</option>
              <option value="4.8">4.8 and above</option>
            </select>
          </Field>
          <Field label="Availability">
            <select
              value={filters.availability ?? ''}
              onChange={(e) => change('availability', e.target.value)}
            >
              <option value="">Any time</option>
              {SLOTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Session type">
            <select value={filters.mode ?? ''} onChange={(e) => change('mode', e.target.value)}>
              <option value="">Any format</option>
              <option value="online">Online</option>
              <option value="in-person">In person</option>
            </select>
          </Field>
          <Field label="City">
            <input
              placeholder="Any city"
              value={filters.city ?? ''}
              onChange={(e) => change('city', e.target.value)}
            />
          </Field>
        </aside>
        <div>
          <div className="results-toolbar">
            <p className="muted small">
              {query.loading
                ? 'Finding your people…'
                : `${query.value?.length ?? 0} guides ready to help you grow`}
            </p>
            <select
              aria-label="Sort guides"
              value={filters.sort ?? 'rating'}
              onChange={(e) => change('sort', e.target.value)}
            >
              <option value="rating">Highest rated</option>
              <option value="price">Price: low to high</option>
              <option value="sessions">Most experienced</option>
            </select>
          </div>
          {query.loading ? (
            <Loading label="Finding your people…" />
          ) : query.error ? (
            <ErrorState message={query.error} retry={query.reload} />
          ) : query.value?.length ? (
            <div className="grid guide-grid">
              {query.value.map((g) => (
                <GuideCard guide={g} key={g.id} />
              ))}
            </div>
          ) : (
            <Empty
              title="A different starting point?"
              text="Try another subject, a wider budget, or fewer filters."
              action={<Button onClick={() => setFilters({})}>Clear filters</Button>}
            />
          )}
        </div>
      </div>
    </div>
  )
}
export function GuideProfile() {
  const { id = '' } = useParams()
  const { data, act, busy } = useApp()
  const query = useQuery(() => api.guide(id), [id])
  const [slot, setSlot] = useState('')
  const navigate = useNavigate()
  if (query.loading)
    return (
      <div className="container">
        <Loading />
      </div>
    )
  if (query.error || !query.value)
    return (
      <div className="container">
        <ErrorState message={query.error || 'Guide not found.'} />
        <ArrowLink to="/guides">Explore guides</ArrowLink>
      </div>
    )
  const g = query.value
  const request = async (callNow: boolean) => {
    if (data?.account?.role !== 'learner') {
      navigate(`/login?role=learner&next=/guides/${id}`)
      return
    }
    const s = await act(
      () =>
        api.requestSession({
          guideId: g.id,
          goal: data.intake.goal,
          slot: slot || g.availability[0],
          callNow,
        }),
      'Your request is on its way.',
    )
    if (s) navigate('/learn/match')
  }
  return (
    <div className="container profile-page">
      <Link to="/guides" className="text-link small">
        ← All guides
      </Link>
      <div className="profile-layout">
        <div>
          <div className="profile-hero">
            <Avatar name={g.name} color={g.color} large />
            <div>
              <Pill good>
                <BadgeCheck size={14} />
                Verified guide
              </Pill>
              <h1>{g.name}</h1>
              <p className="muted">{g.title}</p>
              <div className="row wrap small muted">
                <span>
                  <MapPin size={14} />
                  {g.city}
                </span>
                <span>
                  <Star size={14} className="star" />
                  {g.rating} · {g.reviewCount} reviews
                </span>
                <span>
                  <HeartHandshake size={14} />
                  {g.sessions} sessions
                </span>
              </div>
            </div>
          </div>
          <Panel>
            <h2>A little about me</h2>
            <p className="muted">{g.bio}</p>
            <div className="chips">
              {g.subjects.map((s) => (
                <Pill key={s}>{s}</Pill>
              ))}
            </div>
            <div className="profile-details">
              <div>
                <Globe size={19} />
                <strong>We can talk in</strong>
                <p className="muted">{g.languages.join(', ')}</p>
              </div>
              <div>
                <Calendar size={19} />
                <strong>Your starting point</strong>
                <p className="muted">{g.levels.join(' · ')}</p>
              </div>
            </div>
          </Panel>
          <Panel>
            <h2>From the people I’ve guided</h2>
            {g.reviews.length ? (
              g.reviews.map((r, i) => (
                <article className="review" key={i}>
                  <div className="row between">
                    <strong>{r.name}</strong>
                    <span className="star">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="muted">{r.text}</p>
                </article>
              ))
            ) : (
              <p className="muted">Be one of this guide’s first learners.</p>
            )}
          </Panel>
        </div>
        <Panel className="booking-panel">
          <Pill good>Taking new learners</Pill>
          <h2>
            {g.rate === 0 ? 'A little time. No fee.' : `Rs ${g.rate}`}
            <span className="small muted"> / session</span>
          </h2>
          <p className="muted small">
            A focused conversation, practical next steps, and room for your questions.
          </p>
          <Field label="Choose a preferred time">
            <select value={slot || g.availability[0]} onChange={(e) => setSlot(e.target.value)}>
              {g.availability.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <div className="row wrap">
            {g.mode.map((m) => (
              <Pill key={m}>{m === 'online' ? 'Online' : 'In person'}</Pill>
            ))}
          </div>
          <Button disabled={busy} onClick={() => void request(false)}>
            Request a session
            <ArrowRight size={16} />
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void request(true)}>
            Call now
          </Button>
          <p className="small muted">
            {data?.account?.role === 'learner'
              ? `Your goal: ${data.intake.goal}`
              : 'Choose a learner account to request a session.'}
            <br />
            Demo calls use placeholder video tiles.
          </p>
        </Panel>
      </div>
    </div>
  )
}
