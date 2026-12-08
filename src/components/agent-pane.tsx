import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Bot, Check, CircleHelp, Send, Sparkles, Wrench, WifiOff } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { api } from '@/api'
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
  update_learner_profile: 'Understanding your learning goal',
  ask_learner: 'Checking a missing preference',
  search_guides: 'Searching verified guides',
  score_guides: 'Scoring the best matches',
  explain_match: 'Explaining a match',
  parse_members: 'Reading your member list',
  match_guides_for_cohort: 'Finding guides for your cohort',
  make_groups: 'Making balanced groups',
  flag_for_review: 'Checking decisions for you',
  draft_guide_profile: 'Drafting your guide profile',
  check_formalities: 'Checking the formalities',
  brief_for_guide: 'Preparing your learner brief',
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
      const response = await api.agent({
        agent,
        messages: next,
        context: { ...context, profile: result?.data.profile ?? context?.profile },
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
    // An incoming request is keyed by session ID; run its brief once, not on every dashboard poll.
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
        {step.name === 'ask_learner' ? (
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
      aria-label={`${agent === 'match' ? 'Match' : agent === 'group' ? 'Group' : 'Onboarding'} agent`}
    >
      <header className="agent-heading row between wrap">
        <div className="row">
          <span className="agent-avatar">
            <Bot size={23} />
          </span>
          <div>
            <p className="eyebrow">SEVASETU ASSISTANT</p>
            <h2>
              {context?.learner
                ? 'Before you answer'
                : agent === 'match'
                  ? 'Tell us in your own words.'
                  : agent === 'group'
                    ? 'Bring your people. Find the balance.'
                    : 'Your experience, a head start.'}
            </h2>
          </div>
        </div>
        <Pill good>
          <Sparkles size={12} />
          AI suggests, you decide
        </Pill>
      </header>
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
            {context?.learner
              ? 'Learner facts only. Confirm anything missing in your conversation.'
              : 'Nothing is booked, published or created until you confirm.'}
          </p>
        </aside>
      </div>
    </section>
  )
}
