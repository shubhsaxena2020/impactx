import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Bot, Check, CircleHelp, Send, Sparkles, Wrench, WifiOff } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { requestAgent } from '@/api/agent-client'
import type {
  AgentContext,
  AgentKind,
  AgentRequest,
  AgentResponse,
  AgentStep,
} from '@/api/agent-schema'
import { AnimatedList } from '@/components/ui/animated-list'
import { Skeleton } from '@/components/ui/skeleton'
import { Button, Pill } from './shared'

const labels: Record<string, string> = {
  draft_project: 'Drafting roles and shifts',
  build_balanced_team: 'Balancing the team',
  update_volunteer_profile: 'Updating your volunteer profile',
  search_and_score_projects: 'Finding and scoring projects',
  check_formalities: 'Checking profile requirements',
  summarise_attendance: 'Calculating service hours',
  draft_safe_help: 'Drafting a safe help request',
  check_safety: 'Checking safety rules',
  ask_volunteer: 'Asking one question',
}

export function AgentPane({
  agent,
  context,
  greeting,
  placeholder,
  example,
  onResult,
  compact = false,
  initialMessage,
}: {
  agent: AgentKind
  context?: AgentContext
  greeting: string
  placeholder?: string
  example?: string
  onResult?: (response: AgentResponse) => void
  compact?: boolean
  initialMessage?: string
}) {
  const [messages, setMessages] = useState<AgentRequest['messages']>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (!busy) return
    const t = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(t)
  }, [busy])
  const [result, setResult] = useState<AgentResponse | null>(null)
  const [error, setError] = useState('')
  const started = useRef(false)
  const history = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const id = useId()
  async function send(text: string) {
    if (!text.trim() || busy) return
    const next = [...messages, { role: 'user' as const, content: text.trim() }].slice(-19)
    setMessages(next)
    setInput('')
    setBusy(true)
    setError('')
    try {
      const response = await requestAgent({
        agent,
        messages: next,
        context: {
          ...context,
          profile: result?.data.profile
            ? { ...result.data.profile, maskedId: 'masked' }
            : context?.profile,
          draft: context?.draft ?? result?.data.projectDraft?.project,
          help: result?.data.helpTask ?? context?.help,
        },
      })
      setResult(response)
      setMessages([...next, { role: 'assistant', content: response.reply.slice(0, 4000) }])
      onResult?.(response)
    } catch {
      setError(
        'This request could not be read. Shorten the message and try again, or use the form below.',
      )
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (initialMessage && !started.current) {
      started.current = true
      void send(initialMessage)
    }
    // Start a supplied prompt only once per mounted agent pane.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (messages.length)
      history.current?.scrollTo({ top: history.current.scrollHeight, behavior: 'instant' })
  }, [messages.length])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void send(input)
  }
  const row = (step: AgentStep, i: number) => (
    <div className="agent-step" key={`${step.name}-${i}`}>
      <span className="agent-step-icon">
        {step.name === 'ask_volunteer' ? (
          <CircleHelp size={16} />
        ) : step.kind === 'tool' ? (
          <Wrench size={15} />
        ) : (
          <Check size={16} />
        )}
      </span>
      <div>
        <strong>{labels[step.name] ?? step.name}</strong>
        <p>{step.summary}</p>
      </div>
      <span className="agent-duration">
        {step.ms < 1000 ? `${step.ms} ms` : `${(step.ms / 1000).toFixed(1)} s`}
      </span>
    </div>
  )
  return (
    <section
      className={`agent-pane panel ${compact ? 'agent-compact' : ''}`}
      aria-label={`${agent} agent`}
    >
      <header className="agent-heading row between wrap">
        <div className="row">
          <span className="agent-avatar">
            <Bot size={23} />
          </span>
          <div>
            <p className="eyebrow">SEVASETU ASSISTANT</p>
            <h2>
              {
                {
                  project: 'Turn an idea into a project.',
                  team: 'Build a team that fits.',
                  match: 'Find my project.',
                  onboarding: 'Your service starts here.',
                  impact: 'Make every hour count.',
                  help: 'A little help, safely.',
                }[agent]
              }
            </h2>
          </div>
        </div>
        <Pill good>
          <Sparkles size={12} />
          AI suggests, you decide
        </Pill>
      </header>
      {result?.notice && (
        <div className="agent-offline" role="status">
          <WifiOff size={17} />
          <strong>Busy</strong>
          <span>{result.notice}</span>
        </div>
      )}
      {result?.offline && (
        <div className="agent-offline" role="status">
          <WifiOff size={17} />
          <strong>Offline demo agent (AI unavailable)</strong>
          <span>Using deterministic tools on this device.</span>
        </div>
      )}
      <div className="agent-layout">
        <div className="agent-conversation">
          <div
            ref={history}
            className="agent-messages"
            role="log"
            tabIndex={0}
            aria-label="Conversation"
            aria-live="polite"
          >
            <div className="agent-message assistant">
              <span className="eyebrow">ASSISTANT</span>
              <p>{greeting}</p>
            </div>
            {messages
              .filter((m) => !compact || m.role === 'assistant')
              .map((message, i) => (
                <div className={`agent-message ${message.role}`} key={i}>
                  <span className="eyebrow">{message.role === 'user' ? 'YOU' : 'ASSISTANT'}</span>
                  <p className="preserve-lines">{message.content}</p>
                </div>
              ))}
            {busy && (
              <div className="agent-loading" role="status">
                <span className="row small">
                  <Sparkles size={15} />
                  Working through your request…
                </span>
                {slow && (
                  <span className="muted small">
                    Taking longer than usual. Still working; if it takes too long you get the
                    offline demo agent.
                  </span>
                )}
                <Skeleton className="h-3 w-4/5 bg-[var(--surface-2)]" />
                <Skeleton className="h-3 w-3/5 bg-[var(--surface-2)]" />
              </div>
            )}
          </div>
          {!compact && (
            <form onSubmit={submit} className="agent-compose">
              <label htmlFor={id}>Message your assistant</label>
              <textarea
                id={id}
                required
                maxLength={4000}
                rows={3}
                value={input}
                disabled={busy}
                onChange={(e) => setInput(e.target.value)}
                placeholder={placeholder}
              />
              <div className="row between wrap">
                {example && (
                  <button
                    type="button"
                    className="agent-example"
                    disabled={busy}
                    onClick={() => setInput(example)}
                  >
                    Try an example <Sparkles size={12} />
                  </button>
                )}
                <Button type="submit" disabled={busy || !input.trim()}>
                  <Send size={15} />
                  {busy ? 'Working…' : 'Send message'}
                </Button>
              </div>
            </form>
          )}
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
        </div>
        <aside className="agent-activity" aria-label="Agent at work">
          <p className="eyebrow">
            <span className="status-dot" />
            AGENT AT WORK
          </p>
          <p className="small muted">
            {busy
              ? 'Calling tools and checking the results…'
              : result
                ? 'Completed actions. Open decisions stay with you.'
                : 'Follow each action here, from your words to a draft you can review.'}
          </p>
          {result?.steps.length ? (
            reduced ? (
              <div className="agent-step-list">{result.steps.map(row)}</div>
            ) : (
              <AnimatedList key={messages.length} delay={280} className="agent-activity-list">
                {result.steps.map(row)}
              </AnimatedList>
            )
          ) : (
            <div className="agent-idle">
              <Wrench size={23} />
              <p>
                {busy
                  ? 'Your assistant is working. Tool results appear when the response arrives.'
                  : 'Your next step starts with a message.'}
              </p>
            </div>
          )}
          {result && <p className="agent-model">model: {result.model}</p>}
          <p className="small muted agent-note">
            Nothing is published or confirmed until you choose.
          </p>
        </aside>
      </div>
    </section>
  )
}
