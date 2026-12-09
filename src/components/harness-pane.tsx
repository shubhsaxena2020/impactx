import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowUp, Bot, Check, ShieldCheck, Sparkles, Wrench, WifiOff, X } from 'lucide-react'
import { useCommunity } from '@/community/store'
import { volunteerIndex } from '@/community/active'
import { runTurn, resumeTurn } from '@/harness/run'
import type { ChatMsg, RunCtx, StepLog, Turn } from '@/harness/run'
import type { HarnessRole } from '@/harness/tools'
import { getLang } from '@/i18n'
import { CHAT_PREFIX } from './chat-store'
import { Pill } from './shared'
import './agent-chat.css'

/** Shown text: links [Title](/path) become site links, "- " lines become a list. Nothing else is interpreted. */
export function RichText({ text }: { text: string }) {
  const inline = (line: string, key: string) => {
    const parts: ReactNode[] = []
    let last = 0
    for (const m of line.matchAll(/\[([^\]]{1,120})\]\((\/[\w/-]{1,120})\)|\(?(kb:[\w-]+)\)?/g)) {
      parts.push(line.slice(last, m.index))
      parts.push(
        m[3] ? (
          <span key={`${key}-${m.index}`} className="harness-source" title="Source: SevaSetu help notes">
            {m[3].slice(3).replace(/-/g, ' ')}
          </span>
        ) : (
          <Link key={`${key}-${m.index}`} to={m[2]}>
            {m[1]}
          </Link>
        ),
      )
      last = m.index! + m[0].length
    }
    parts.push(line.slice(last).replace(/\*\*/g, ''))
    return parts
  }
  const blocks: ReactNode[] = []
  let items: string[] = []
  const flush = () => {
    if (items.length)
      blocks.push(
        <ul key={`ul-${blocks.length}`}>
          {items.map((t, i) => (
            <li key={i}>{inline(t, `li-${blocks.length}-${i}`)}</li>
          ))}
        </ul>,
      )
    items = []
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (/^[-*•]\s+/.test(line)) items.push(line.replace(/^[-*•]\s+/, ''))
    else {
      flush()
      if (line) blocks.push(<p key={`p-${blocks.length}`}>{inline(line, `p-${blocks.length}`)}</p>)
    }
  }
  flush()
  return <>{blocks}</>
}

/** `ui` marks fixed interface copy (the greeting); real messages are never run through the Hindi translator. */
function Row({ role, children, ui = false }: { role: 'user' | 'assistant'; children: ReactNode; ui?: boolean }) {
  return (
    <div className={`chat-row ${role}`}>
      {role === 'assistant' && (
        <span className="chat-avatar" aria-hidden="true">
          <Bot size={16} />
        </span>
      )}
      <div className="chat-bubble" data-no-translate={ui ? undefined : ''}>
        <span className="sr-only" data-translate="">
          {role === 'user' ? 'You:' : 'Saathi:'}
        </span>
        {children}
      </div>
    </div>
  )
}

interface Saved {
  messages: ChatMsg[]
  steps: StepLog[]
  turn?: Turn
  model?: string
}
export interface TurnMeta {
  ms: number
  tools: number
  model?: string
  offline: boolean
  checked?: Turn['checked']
  actions: string[]
  projectIds: string[]
}

export function HarnessPane({
  role,
  examples,
  onTurn,
}: {
  role: HarnessRole
  examples: string[]
  onTurn?: (meta: TurnMeta) => void
}) {
  const { state, update } = useCommunity()
  const navigate = useNavigate()
  const location = useLocation()
  const live = useRef({ state, update })
  live.current = { state, update }
  const key = `${CHAT_PREFIX}${state.account}:${state.activeOrgId ?? ''}:${state.activeVolunteerIndex ?? ''}:harness`
  const [saved, setSaved] = useState<Saved>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? 'null')
      return v && Array.isArray(v.messages) ? v : { messages: [], steps: [] }
    } catch {
      return { messages: [], steps: [] }
    }
  })
  const [busy, setBusy] = useState(false)
  const [live_steps, setLiveSteps] = useState<StepLog[]>([])
  const [input, setInput] = useState('')
  const id = useId()
  const thread = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const started = useRef(0)

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(saved))
    } catch {
      // Storage full: the chat still works for this visit.
    }
  }, [key, saved])
  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight })
  }, [saved, busy, live_steps])

  const name =
    role === 'org'
      ? undefined
      : state.volunteers[volunteerIndex(state)]?.name.split(' ')[0]
  const ctx = (): RunCtx => ({
    role,
    get state() {
      return live.current.state
    },
    update: (fn) => live.current.update(fn),
    navigate: (path) => navigate(path),
    name,
    page: location.pathname,
    lang: getLang(),
    onStep: (s) => setLiveSteps((all) => [...all, s]),
  })
  const done = (turn: Turn) => {
    setSaved({ messages: turn.messages, steps: turn.steps, turn: turn.pending ? turn : undefined, model: turn.offline ? undefined : turn.model })
    if (!turn.pending) {
      const projectIds = [...new Set([...(turn.reply ?? '').matchAll(/\]\(\/projects\/([\w-]+)\)/g)].map((m) => m[1]))]
      onTurn?.({
        ms: Date.now() - started.current,
        tools: turn.steps.filter((s) => s.name !== 'fact_check').length,
        model: turn.model,
        offline: !!turn.offline,
        checked: turn.checked,
        actions: turn.actionsDone,
        projectIds,
      })
      requestAnimationFrame(() => box.current?.focus())
    }
  }
  const send = async (text: string) => {
    const t = text.trim()
    if (!t || busy || saved.turn?.pending) return
    setInput('')
    setBusy(true)
    setLiveSteps([])
    started.current = Date.now()
    setSaved((s) => ({ ...s, messages: [...s.messages, { role: 'user', content: t }] }))
    try {
      done(await runTurn(saved.messages, t, ctx()))
    } finally {
      setBusy(false)
    }
  }
  const decide = async (approved: boolean) => {
    const turn = saved.turn
    if (!turn?.pending || busy) return
    setBusy(true)
    setLiveSteps(turn.steps)
    // The card is answered: hide it while Saathi carries on.
    setSaved((s) => ({ ...s, turn: undefined }))
    try {
      done(await resumeTurn(turn, approved, ctx()))
    } finally {
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void send(input)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void send(input)
    }
  }
  const pending = saved.turn?.pending
  const shown = saved.messages.filter(
    (m): m is Extract<ChatMsg, { role: 'user' | 'assistant' }> =>
      (m.role === 'user' || m.role === 'assistant') && !!m.content?.trim() && !(m.role === 'assistant' && m.tool_calls?.length),
  )
  const steps = busy ? live_steps : saved.steps
  const lastTurn = [...saved.messages].reverse().find((m) => m.role === 'assistant' && !m.tool_calls)
  const offline = saved.steps.some((s) => s.id.startsWith('offline_'))
  return (
    <section className="agent-pane panel harness-pane" aria-label="Saathi agent">
      <header className="agent-heading row between wrap">
        <div className="row">
          <span className="agent-avatar">
            <Bot size={23} />
          </span>
          <div>
            <p className="eyebrow">SAATHI · WORKS ACROSS THE SITE</p>
            <h2>{role === 'org' ? 'Run your projects by chat.' : 'Ask, apply and track by chat.'}</h2>
          </div>
        </div>
        <Pill good>
          <ShieldCheck size={12} />
          Answers from site data, you confirm changes
        </Pill>
      </header>
      {offline && (
        <div className="agent-offline" role="status">
          <WifiOff size={17} />
          <strong>AI unavailable</strong>
          <span>Answered straight from the site data on this device.</span>
        </div>
      )}
      <div className="agent-layout">
        <div className="agent-conversation">
          <div ref={thread} className="chat-thread" role="log" tabIndex={0} aria-label="Conversation" aria-live="polite">
            <Row role="assistant" ui>
              <p>
                {role === 'org'
                  ? 'Hi! I can look up your projects and applicants, draft a team, invite people, confirm or decline applications and publish new projects. Every change waits for your OK.'
                  : `Hi${name ? ` ${name}` : ''}! I can search projects, rank the best matches for you, apply to a shift, answer invitations, check you in and update your profile. Every change waits for your OK.`}
              </p>
            </Row>
            {shown.map((m, i) => (
              <Row role={m.role} key={i}>
                {m.role === 'assistant' ? <RichText text={m.content ?? ''} /> : <p>{m.content}</p>}
              </Row>
            ))}
            {pending && (
              <div className="harness-confirm" role="group" aria-label="Confirm this change">
                <p className="eyebrow">SAATHI WANTS TO</p>
                <strong>{pending.title}</strong>
                <ul>
                  {pending.lines.filter(Boolean).map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
                <div className="row">
                  <button type="button" className="sv-btn" disabled={busy} onClick={() => void decide(true)}>
                    <Check size={16} aria-hidden="true" /> Confirm
                  </button>
                  <button type="button" className="sv-btn-outline" disabled={busy} onClick={() => void decide(false)}>
                    <X size={16} aria-hidden="true" /> Cancel
                  </button>
                </div>
              </div>
            )}
            {busy && (
              <div className="chat-row assistant">
                <span className="chat-avatar" aria-hidden="true">
                  <Bot size={16} />
                </span>
                <div className="chat-bubble chat-typing" role="status">
                  <span className="chat-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>{live_steps.length ? `${live_steps[live_steps.length - 1].label}…` : 'Thinking…'}</span>
                </div>
              </div>
            )}
          </div>
          {!saved.messages.length && !busy && (
            <div className="chat-chips">
              {examples.map((ex) => (
                <button key={ex} type="button" className="chat-chip" onClick={() => void send(ex)}>
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{ex}</span>
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="chat-composer">
            <label htmlFor={id} className="sr-only">
              Message Saathi
            </label>
            <textarea
              ref={box}
              id={id}
              maxLength={4000}
              rows={1}
              value={input}
              disabled={busy || !!pending}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={pending ? 'Confirm or cancel the change above first' : 'Ask Saathi anything about your work on SevaSetu…'}
              enterKeyHint="send"
            />
            <button type="submit" className="chat-send" aria-label={busy ? 'Working…' : 'Send message'} disabled={busy || !!pending || !input.trim()}>
              <ArrowUp size={20} aria-hidden="true" />
            </button>
          </form>
          <div className="row between wrap">
            <p className="chat-hint">Enter to send · Shift + Enter for a new line</p>
            {!!saved.messages.length && !busy && (
              <button type="button" className="sv-link-btn" onClick={() => setSaved({ messages: [], steps: [] })}>
                New chat
              </button>
            )}
          </div>
        </div>
        <aside className="agent-activity" aria-label="Agent at work">
          <p className="eyebrow">
            <span className="status-dot" />
            AGENT AT WORK
          </p>
          <p className="small muted">
            {busy ? 'Looking things up on the site…' : lastTurn ? 'Every step of the last answer.' : 'Each tool Saathi uses shows up here.'}
          </p>
          {steps.length ? (
            <div className="agent-step-list">
              {steps.map((s, i) => (
                <div className="agent-step" key={`${s.id}-${i}`} data-ok={s.ok}>
                  <span className="agent-step-icon">
                    {s.name === 'fact_check' ? <ShieldCheck size={16} /> : s.ok ? <Wrench size={15} /> : <X size={15} />}
                  </span>
                  <div>
                    <strong>{s.label}</strong>
                    <p>{s.summary}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="agent-idle">
              <Wrench size={23} />
              <p>{pending ? 'Waiting for your Confirm or Cancel on the card.' : 'Your next step starts with a message.'}</p>
            </div>
          )}
          {saved.model && <p className="agent-model">model: {saved.model} via 9Router</p>}
          <p className="small muted agent-note">Reads run at once. Nothing changes until you press Confirm.</p>
        </aside>
      </div>
    </section>
  )
}
