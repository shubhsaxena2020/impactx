import { ArrowDown } from 'lucide-react'
import { bridgeParts } from './bridgeMotion'

const titles = [
  'A strong foundation.',
  'People make the crossing.',
  'Useful. And accountable.',
  'Care, built into the structure.',
  'Together, a bridge of service.',
]

export default function BridgeStory({ active, fallback }: { active: number; fallback: boolean }) {
  return (
    <section
      id="bridge-story"
      className={`ix-bridge-story ${fallback ? 'ix-static-story' : ''}`}
      aria-labelledby="bridge-title"
    >
      <div className="ix-bridge-stage">
        <div className="ix-wrap ix-bridge-content">
          <div className="ix-bridge-heading">
            <span className="ix-eyebrow">HOW SEVASETU IS BUILT</span>
            <h2 id="bridge-title">
              Every part <br />
              has a purpose.
            </h2>
            <p>A bridge works because its parts work together. So does a community.</p>
            {!fallback && (
              <span className="ix-bridge-cue">
                <ArrowDown size={15} /> Scroll to explore the bridge
              </span>
            )}
          </div>
          <div className="ix-bridge-narrative" aria-live="off">
            <div className="ix-bridge-chapter">
              <span className="ix-label">{String(active + 1).padStart(2, '0')} / 05</span>
              <h3>{titles[active]}</h3>
            </div>
            <div className="ix-bridge-mappings">
              {bridgeParts.map((part, i) => (
                <article
                  key={part.id}
                  data-bridge-item={part.id}
                  data-state={
                    fallback
                      ? 'on'
                      : active === 4
                        ? 'all'
                        : Math.floor(i / 2) === active
                          ? 'on'
                          : 'off'
                  }
                  data-current={!fallback && Math.floor(i / 2) === active}
                >
                  <div className="ix-bridge-item-head">
                    <h4>{part.role}</h4>
                    <span className="ix-label">{part.part}</span>
                  </div>
                  <div className="ix-bridge-item-body">
                    <p>{part.text}</p>
                  </div>
                </article>
              ))}
            </div>
            {active === 4 && (
              <p className="ix-bridge-together">Eight parts. One connected path to service.</p>
            )}
            {!fallback && (
              <div className="ix-bridge-steps" aria-hidden="true">
                {titles.map((title, i) => (
                  <i key={title} data-active={active === i} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
