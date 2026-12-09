import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import { Check, ChevronDown, Search, X } from 'lucide-react'

export type FilterOption = { value: string; label: string }

/** Popover content is portalled; keep it inside `.sv-light` so the skin tokens apply. */
function useSkinRoot() {
  const ref = useRef<HTMLDivElement>(null)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  return {
    ref,
    root,
    sync: () => setRoot(ref.current?.closest<HTMLElement>('.sv-light') ?? null),
  }
}

function OptionList({
  label,
  options,
  value,
  searchable,
  onPick,
}: {
  label: string
  options: FilterOption[]
  value: string
  searchable?: boolean
  onPick: (value: string) => void
}) {
  const id = useId()
  const [term, setTerm] = useState('')
  const shown = useMemo(() => {
    const t = term.trim().toLowerCase()
    return t ? options.filter((o) => o.value === '' || o.label.toLowerCase().includes(t)) : options
  }, [options, term])
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)))
  const index = Math.min(active, shown.length - 1)
  const listId = `${id}-list`
  const optionId = (i: number) => `${id}-opt-${i}`
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive(Math.min(index + 1, shown.length - 1))
    else if (e.key === 'ArrowUp') setActive(Math.max(index - 1, 0))
    else if (e.key === 'Home' && !searchable) setActive(0)
    else if (e.key === 'End' && !searchable) setActive(shown.length - 1)
    else if (e.key === 'Enter' && shown[index]) onPick(shown[index].value)
    else return
    e.preventDefault()
    requestAnimationFrame(() =>
      document.getElementById(optionId(Math.max(0, index)))?.scrollIntoView({ block: 'nearest' }),
    )
  }
  const list = (
    <div
      id={listId}
      role="listbox"
      aria-label={label}
      aria-activedescendant={shown.length ? optionId(index) : undefined}
      tabIndex={searchable ? -1 : 0}
      className="mp-options"
      onKeyDown={searchable ? undefined : onKeyDown}
    >
      {shown.map((o, i) => (
        <div
          key={o.value || '__all'}
          id={optionId(i)}
          role="option"
          aria-selected={o.value === value}
          data-active={i === index}
          className="mp-option"
          onMouseMove={() => setActive(i)}
          onClick={() => onPick(o.value)}
        >
          <span>{o.label}</span>
          {o.value === value && <Check aria-hidden="true" size={16} />}
        </div>
      ))}
      {!shown.length && <p className="mp-empty">No matches</p>}
    </div>
  )
  return (
    <>
      {searchable && (
        <div className="mp-list-search">
          <Search aria-hidden="true" size={16} />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={shown.length ? optionId(index) : undefined}
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder={`Search ${label.toLowerCase()}`}
            autoComplete="off"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
          />
        </div>
      )}
      {list}
    </>
  )
}

function FilterPill({
  name,
  allLabel,
  valueLabel,
  active,
  onClear,
  root,
  children,
}: {
  name: string
  allLabel: string
  valueLabel: string
  active: boolean
  onClear: () => void
  root: HTMLElement | null
  children: (close: () => void) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <span className="mp-pill" data-active={active}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button type="button" className="mp-pill-btn" aria-label={`${name}: ${active ? valueLabel : allLabel}`}>
            <span>{active ? `${name}: ${valueLabel}` : name}</span>
            <ChevronDown aria-hidden="true" size={16} />
          </button>
        </Popover.Trigger>
        <Popover.Portal container={root}>
          <Popover.Content
            className="mp-popover"
            align="start"
            sideOffset={8}
            collisionPadding={12}
            onOpenAutoFocus={(e) => {
              // Land on the search box / listbox / date field rather than the popover frame.
              e.preventDefault()
              ;(e.currentTarget as HTMLElement)
                .querySelector<HTMLElement>('input, [role="listbox"]')
                ?.focus()
            }}
          >
            {children(() => setOpen(false))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {active && (
        <button type="button" className="mp-pill-x" aria-label={`Clear ${name} filter`} onClick={onClear}>
          <X aria-hidden="true" size={14} />
        </button>
      )}
    </span>
  )
}

export type FilterValues = {
  q: string
  district: string
  cause: string
  mode: string
  skill: string
  date: string
}

const allOf = (all: string, items: readonly string[]): FilterOption[] => [
  { value: '', label: all },
  ...items.map((v) => ({ value: v, label: v })),
]

export function FilterBar({
  values,
  set,
  clearAll,
  districts,
  causes,
  skills,
}: {
  values: FilterValues
  set: <K extends keyof FilterValues>(key: K, value: FilterValues[K]) => void
  clearAll: () => void
  districts: readonly string[]
  causes: readonly string[]
  skills: readonly string[]
}) {
  const { ref, root, sync } = useSkinRoot()
  const anyActive = Object.values(values).some(Boolean)
  const modes: FilterOption[] = [
    { value: '', label: 'All modes' },
    { value: 'on-site', label: 'On-site' },
    { value: 'online', label: 'Online' },
  ]
  const lists = [
    { key: 'district', name: 'District', all: 'All districts', options: allOf('All districts', districts), searchable: true },
    { key: 'cause', name: 'Cause', all: 'All causes', options: allOf('All causes', causes) },
    { key: 'mode', name: 'Mode', all: 'All modes', options: modes },
    { key: 'skill', name: 'Skill', all: 'All skills', options: allOf('All skills', skills) },
  ] as const
  return (
    <div
      className="mp-bar"
      role="search"
      aria-label="Filter community projects"
      ref={(el) => {
        ref.current = el
        if (el && !root) sync()
      }}
    >
      <div className="mp-search">
        <Search aria-hidden="true" size={18} />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search title, cause, skill or place"
          value={values.q}
          onChange={(e) => set('q', e.target.value)}
        />
      </div>
      <div className="mp-pills">
        {lists.map((l) => {
          const v = values[l.key]
          return (
            <FilterPill
              key={l.key}
              name={l.name}
              allLabel={l.all}
              valueLabel={l.options.find((o) => o.value === v)?.label ?? v}
              active={!!v}
              onClear={() => set(l.key, '')}
              root={root}
            >
              {(close) => (
                <OptionList
                  label={l.name}
                  options={l.options}
                  value={v}
                  searchable={'searchable' in l && l.searchable}
                  onPick={(next) => {
                    set(l.key, next)
                    close()
                  }}
                />
              )}
            </FilterPill>
          )
        })}
        <FilterPill
          name="Date"
          allLabel="Any date"
          valueLabel={values.date}
          active={!!values.date}
          onClear={() => set('date', '')}
          root={root}
        >
          {(close) => (
            <div className="mp-date">
              <label>
                <span>Shift date</span>
                <input type="date" value={values.date} onChange={(e) => set('date', e.target.value)} />
              </label>
              <div className="mp-date-actions">
                <button
                  type="button"
                  className="mp-link"
                  onClick={() => {
                    set('date', '')
                    close()
                  }}
                >
                  Any date
                </button>
                <button type="button" className="mp-link mp-link-strong" onClick={close}>
                  Done
                </button>
              </div>
            </div>
          )}
        </FilterPill>
        {anyActive && (
          <button type="button" className="mp-clear" onClick={clearAll}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  )
}
