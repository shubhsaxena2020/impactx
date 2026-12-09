import { useState } from 'react'
import { toast } from 'sonner'
import { AgentPane } from '../components/agent-pane'
import { Button, Field, PageTitle, Pill } from '../components/shared'
import { useCommunity } from './store'
import { useAgentContext, Decisions } from './organisation'
import type { HelpTask } from './types'
import { redactSensitive } from '../api/agent-safety'
export function CommunityHelp() {
  const { state, update } = useCommunity()
  const context = useAgentContext()
  const [task, setTask] = useState<HelpTask>()
  const [confirm, setConfirm] = useState(false)
  const v = state.volunteers.find((v) => v.id === task?.volunteerId)
  return (
    <>
      <PageTitle
        eyebrow="COMMUNITY MEMBER · HELP AGENT"
        title="A little help, close to home"
        description="Ask for a small task. We keep support online or at a staffed public place."
      />
      <AgentPane
        agent="help"
        context={context}
        greeting="What do you need help with, and in which district? I can draft a small safe task and suggest a verified adult. Please do not share IDs, passwords, OTPs or phone numbers."
        example="Help my mother apply for her pension online in Lucknow this Sunday morning. We can meet at the Aminabad public library help desk."
        onResult={(r) => {
          setTask(r.data.helpTask)
          setConfirm(false)
        }}
      />
      {task && (
        <section className="panel">
          <h2>Safe task draft · you confirm</h2>
          <p>{task.what}</p>
          <div className="grid two">
            <Field label="District">
              <input
                value={task.district}
                onChange={(e) => {
                  setTask({ ...task, district: e.target.value, volunteerId: undefined })
                  setConfirm(false)
                }}
              />
            </Field>
            <Field label="When">
              <input
                value={task.when}
                onChange={(e) => {
                  setTask({ ...task, when: e.target.value })
                  setConfirm(false)
                }}
              />
            </Field>
          </div>
          <p className="small muted">
            Default public venue: {task.locality} · Mode: {task.mode}. Confirm the time with the
            volunteer.
          </p>
          <Decisions items={[task.safety]} />
          <p>
            {v
              ? `Suggested: ${v.name} · ${v.district} · verified adult · ${v.skills.join(', ')}. Availability is pending their confirmation.`
              : 'No verified volunteer assigned. Organisation review required.'}
          </p>
          <label className="row small">
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
            />{' '}
            I agree to public-place or online support, without money or private credential handling.
          </label>
          <Button
            disabled={!confirm}
            onClick={() => {
              update((s) => {
                const saved = {
                  ...task,
                  what: redactSensitive(task.what),
                  district: redactSensitive(task.district),
                  locality: redactSensitive(task.locality),
                  when: redactSensitive(task.when),
                  id: crypto.randomUUID(),
                  status: 'requested' as const,
                }
                s.help.push(saved)
                if (saved.volunteerId)
                  s.notices.push({
                    id: crypto.randomUUID(),
                    recipient: saved.volunteerId,
                    text: 'A safe community help task is awaiting your response.',
                    href: '/volunteer/dashboard',
                  })
              })
              setTask(undefined)
              toast.success('Help request confirmed locally. Volunteer response pending.')
            }}
          >
            Confirm help request
          </Button>
        </section>
      )}
      <section className="panel">
        <h2>Your request status</h2>
        {state.help.length ? (
          state.help.map((h) => (
            <article key={h.id} className="assignment-row">
              <div>
                <h3>{h.what}</h3>
                <p className="small muted">
                  {h.district} · {h.when} · {h.mode}
                </p>
              </div>
              <Pill good>{h.status}</Pill>
            </article>
          ))
        ) : (
          <p className="muted">Your confirmed requests will appear here.</p>
        )}
      </section>
    </>
  )
}
