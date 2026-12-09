import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { ArrowUp, Bot, Check, CircleHelp, Sparkles, Wrench, WifiOff } from 'lucide-react'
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
import { useCommunity } from '@/community/store'
import { CHAT_PREFIX } from './chat-store'
import { Pill } from './shared'
import './agent-chat.css'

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

/** `ui` marks fixed interface copy (the greeting); real messages are never run through the Hindi translator. */
function ChatRow({ role, children, ui = false }: { role: 'user' | 'assistant'; children: React.ReactNode; ui?: boolean }) {
  return (
    <div className={`chat-row ${role}`}>
      {role === 'assistant' && (
        <span className="chat-avatar" aria-hidden="true">
          <Bot size={16} />
        </span>
      )}
      <div className="chat-bubble" data-no-translate={ui ? undefined : ''}>
        <span className="sr-only" data-translate="">
          {role === 'user' ? 'You:' : 'Assistant:'}
        </span>
        {children}
      </div>
    </div>
  )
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
  /** meta.ms is the round-trip time; meta.restored marks a result reloaded from a saved chat. */
  onResult?: (response: AgentResponse, meta: { ms: number; restored: boolean }) => void
  compact?: boolean
  initialMessage?: string
}) {
  // Each signed-in account keeps its own chat per assistant (and per project), until log out.
  const { state } = useCommunity()
  const chatKey = state.account
    ? `${CHAT_PREFIX}${state.account}:${state.activeOrgId ?? ''}:${state.activeVolunteerIndex ?? ''}:${agent}:${context?.project?.id ?? ''}`
    : null
  const [saved] = useState(() => {
    try {
      const raw = chatKey ? localStorage.getItem(chatKey) : null
      return raw
        ? (JSON.parse(raw) as { messages: AgentRequest['messages']; result: AgentResponse | null })
        : null
    } catch {
      return null
    }
  })
  const [messages, setMessages] = useState<AgentRequest['messages']>(saved?.messages ?? [])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (!busy) return
    const t = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(t)
  }, [busy])
  const [result, setResult] = useState<AgentResponse | null>(saved?.result ?? null)
  const [error, setError] = useState('')
  const started = useRef(false)
  const replied = useRef(false)
  const history = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const reduced = useReducedMotion()
  const id = useId()
  async function send(text: string) {
    if (!text.trim() || busy) return
    const next = [...messages, { role: 'user' as const, content: text.trim() }].slice(-19)
    setMessages(next)
    setInput('')
    setBusy(true)
    setError('')
    const began = performance.now()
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
      replied.current = true
      onResult?.(response, { ms: Math.round(performance.now() - began), restored: false })
    } catch {
      setError(
        'This request could not be read. Shorten the message and try again, or use the form below.',
      )
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    // A restored chat hands its last result back to the page (drafts, matches, team).
    if (saved?.result) onResult?.(saved.result, { ms: 0, restored: true })
    if (initialMessage && !started.current && !saved?.messages.length) {
      started.current = true
      void send(initialMessage)
    }
    // Start a supplied prompt only once per mounted agent pane.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!chatKey || busy || !messages.length) return
    try {
      localStorage.setItem(chatKey, JSON.stringify({ messages, result }))
    } catch {
      // Storage full: the chat still works, it just will not be restored.
    }
  }, [chatKey, busy, messages, result])
  // Keep the newest message (or the typing indicator) in view.
  useEffect(() => {
    const el = history.current
    if (el && (messages.length || busy))
      el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'instant' : 'smooth' })
  }, [messages.length, busy, reduced])
  // The composer grows with its text, up to a few lines, like a chat app.
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [input])
  // Give focus back to the composer when a reply lands (not when a saved chat loads).
  useEffect(() => {
    if (busy || !replied.current || compact) return
    replied.current = false
    box.current?.focus({ preventScroll: true })
  }, [busy, compact])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void send(input)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void send(input)
    }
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
  const shown = messages.filter((m) => !compact || m.role === 'assistant')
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
            className="chat-thread"
            role="log"
            tabIndex={0}
            aria-label="Conversation"
            aria-live="polite"
          >
            {!compact && (
              <ChatRow role="assistant" ui>
                <p>{greeting}</p>
              </ChatRow>
            )}
            {shown.map((message, i) => (
              <ChatRow role={message.role} key={i}>
                <p>{message.content}</p>
              </ChatRow>
            ))}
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
                  <span>Working through your request…</span>
                  {slow && (
                    <span className="chat-slow">
                      Taking longer than usual. Still working; if it takes too long you get the
                      offline demo agent.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
          {!compact && (
            <>
              {example && !messages.length && !busy && (
                <div className="chat-chips">
                  <button type="button" className="chat-chip" onClick={() => void send(example)}>
                    <Sparkles size={14} aria-hidden="true" />
                    <span>
                      <b>Try an example</b>
                      {example}
                    </span>
                  </button>
                </div>
              )}
              <form onSubmit={submit} className="chat-composer">
                <label htmlFor={id} className="sr-only">
                  Message your assistant
                </label>
                <textarea
                  ref={box}
                  id={id}
                  maxLength={4000}
                  rows={1}
                  value={input}
                  disabled={busy}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={placeholder ?? 'Message your assistant…'}
                  enterKeyHint="send"
                />
                <button
                  type="submit"
                  className="chat-send"
                  aria-label={busy ? 'Working…' : 'Send message'}
                  disabled={busy || !input.trim()}
                >
                  <ArrowUp size={20} aria-hidden="true" />
                </button>
              </form>
              <p className="chat-hint">Enter to send · Shift + Enter for a new line</p>
            </>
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
