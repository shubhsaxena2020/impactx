import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Check, ChevronRight, Play, RotateCcw, Terminal } from 'lucide-react'
import { agentExamples, runExample } from './demo'
import type { AgentKind } from '../api/agent-schema'

export default function AgentConsole() {
  const [agent, setAgent] = useState<AgentKind>('project')
  const result = useMemo(() => runExample(agent), [agent])
  const [visible, setVisible] = useState(result.steps.length)
  const [playing, setPlaying] = useState(false)
  const example = agentExamples.find((a) => a.id === agent)!
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(
      () => setVisible((v) => Math.min(v + 1, result.steps.length)),
      650,
    )
    return () => clearInterval(timer)
  }, [playing, result.steps.length])
  useEffect(() => {
    if (visible === result.steps.length) setPlaying(false)
  }, [visible, result.steps.length])
  const data = result.data
  return (
    <div className="ix-console">
      <div className="ix-console-bar">
        <span>
          <Terminal size={16} /> Agent workbench
        </span>
        <span className="ix-status">
          <i /> Offline demo engine
        </span>
      </div>
      <div className="ix-tabs" role="tablist" aria-label="Agent examples">
        {agentExamples.map((a, i) => (
          <button
            key={a.id}
            id={`tab-${a.id}`}
            role="tab"
            aria-selected={agent === a.id}
            aria-controls="agent-output"
            tabIndex={agent === a.id ? 0 : -1}
            onClick={() => {
              setAgent(a.id)
              setVisible(99)
              setPlaying(false)
            }}
            onKeyDown={(e) => {
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                e.preventDefault()
                const next =
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? 4
                      : (i + (e.key === 'ArrowRight' ? 1 : 4)) % 5
                document.getElementById(`tab-${agentExamples[next].id}`)?.click()
                document.getElementById(`tab-${agentExamples[next].id}`)?.focus()
              }
            }}
          >
            {a.name}
          </button>
        ))}
      </div>
      <div id="agent-output" role="tabpanel" aria-labelledby={`tab-${agent}`}>
        <div className="ix-message">
          <span className="ix-label">YOUR REQUEST</span>
          <p>“{example.prompt}”</p>
        </div>
        <div className="ix-tool-list" aria-live="polite" aria-busy={playing}>
          {result.steps.slice(0, visible).map((step, i) => (
            <div className="ix-tool" key={`${agent}-${i}`}>
              <span className="ix-tool-check">
                <Check size={13} />
              </span>
              <div>
                <span className={step.kind === 'tool' ? 'ix-code' : 'ix-label'}>{step.name}</span>
                <p>{step.summary}</p>
              </div>
              <span className="ix-tool-index">{String(i + 1).padStart(2, '0')}</span>
            </div>
          ))}
        </div>
        {visible >= result.steps.length && (
          <div className="ix-result">
            <span className="ix-label">TOOL OUTPUT · READ-ONLY EXAMPLE</span>
            {data.projectDraft && (
              <>
                <div className="ix-result-grid">
                  {data.projectDraft.project.roles.map((r) => (
                    <div key={r.id}>
                      <b>
                        {r.count} × {r.name}
                      </b>
                      <span>
                        {r.skills.join(', ')} · {r.languages.join(', ')} · age {r.minimumAge}+
                      </span>
                    </div>
                  ))}
                </div>
                <p>
                  {data.projectDraft.project.shifts
                    .map((s) => `${s.date}, ${s.start}–${s.end}`)
                    .join(' / ')}{' '}
                  IST
                </p>
                <b>Needs your decision</b>
                <ul>
                  {data.projectDraft.decisions.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <p className="ix-note">
                  40 participants is the requested audience, not the volunteer count. Women-only
                  roles are not inferred from the audience.
                </p>
              </>
            )}
            {data.team && (
              <>
                <p>{data.team.picks.length} role/shift recommendations.</p>
                {data.team.picks.slice(0, 4).map((p) => (
                  <p key={`${p.volunteerId}-${p.shiftId}-${p.roleId}`}>
                    <b>{p.name}</b> · {p.roleId} / {p.shiftId}
                    <br />
                    {p.reason}
                  </p>
                ))}
                {data.team.gaps.map((g) => (
                  <p key={g} className="ix-warning">
                    {g}
                  </p>
                ))}
              </>
            )}
            {data.matches && (
              <>
                {data.matches.length === 0 && (
                  <p>
                    No eligible matches for this profile. Change the dates or travel radius in the
                    app.
                  </p>
                )}
                {data.matches.map((m) => (
                  <div className="ix-match-result" key={m.projectId}>
                    <strong>
                      {m.score}
                      <small>/100</small>
                    </strong>
                    <div>
                      <b>{m.projectTitle}</b>
                      <p>{m.reason}</p>
                      <span className="ix-note">
                        Skills {m.breakdown.skills} · language {m.breakdown.language} · distance{' '}
                        {m.breakdown.distance} · availability {m.breakdown.availability} · cause{' '}
                        {m.breakdown.cause}
                      </span>
                    </div>
                  </div>
                ))}
              </>
            )}
            {data.helpTask && (
              <>
                <b>
                  {data.helpTask.district} · {data.helpTask.locality}
                </b>
                <p>{data.helpTask.what}</p>
                <p>{data.helpTask.when}</p>
                <p>{data.helpTask.safety}</p>
              </>
            )}
            {data.impact && (
              <>
                <div className="ix-result-grid">
                  <div>
                    <b>{data.impact.hours} hours</b>
                    <span>From recorded attendance</span>
                  </div>
                  <div>
                    <b>{data.impact.volunteers} volunteers</b>
                    <span>With confirmed attendance</span>
                  </div>
                </div>
                <p>{data.impact.notes}</p>
                <p className="ix-note">
                  This example starts with no check-ins. Zero is the truthful result. The seeded
                  certificate below is a separate synthetic record.
                </p>
              </>
            )}
            {!!data.issues?.length && (
              <ul>
                {data.issues.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            )}
            <div className="ix-confirm">
              <Check size={17} />
              <strong>AI draft, you confirm.</strong>
              <span>Nothing published or issued.</span>
            </div>
          </div>
        )}
      </div>
      <div className="ix-console-footer">
        <button
          className="ix-text-button"
          disabled={playing}
          onClick={() => {
            setVisible(0)
            setPlaying(true)
          }}
        >
          {playing ? <Play size={14} /> : <RotateCcw size={14} />}
          {playing ? 'Playing tool steps…' : 'Replay this run'}
        </button>
        <Link to={example.to}>
          Open in the app <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  )
}
