import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { CircleAlert, Info, X } from 'lucide-react'
import { Link } from 'react-router'
import { initials } from './ext'

/** Number that counts up once it scrolls into view. The final value is always in the DOM for screen readers. */
export function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) return
    const controls = animate(0, value, {
      duration: 0.9,
      ease: 'easeOut',
      onUpdate: (n) => setShown(Math.round(n)),
    })
    return () => controls.stop()
  }, [value, reduced])
  return (
    <span ref={ref} className="sv-count">
      <span aria-hidden="true">
        {reduced ? value : shown}
        {suffix}
      </span>
      <span className="sv-sr">
        {value}
        {suffix}
      </span>
    </span>
  )
}

export function Initials({
  name,
  size = 44,
  photo,
}: {
  name: string
  size?: number
  photo?: string
}) {
  return (
    <span
      className="sv-initials"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {photo ? <img src={photo} alt="" /> : initials(name)}
    </span>
  )
}

export function Banner({
  tone = 'info',
  children,
  onDismiss,
  action,
}: {
  tone?: 'info' | 'warn' | 'good'
  children: ReactNode
  onDismiss?: () => void
  action?: ReactNode
}) {
  return (
    <motion.div
      className={`sv-banner sv-banner-${tone}`}
      role="status"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      layout
    >
      <span className="sv-banner-icon" aria-hidden="true">
        {tone === 'warn' ? <CircleAlert size={20} /> : <Info size={20} />}
      </span>
      <p>{children}</p>
      {action}
      {onDismiss && (
        <button className="sv-icon-btn" onClick={onDismiss} aria-label="Dismiss notice">
          <X size={20} />
        </button>
      )}
    </motion.div>
  )
}

export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  idPrefix,
}: {
  label: string
  tabs: { id: T; label: string; count?: number }[]
  value: T
  onChange: (v: T) => void
  idPrefix: string
}) {
  return (
    <div className="sv-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          id={`${idPrefix}-tab-${t.id}`}
          aria-selected={value === t.id}
          aria-controls={`${idPrefix}-panel`}
          className="sv-tab"
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className="sv-tab-count">{t.count}</span>}
          {value === t.id && (
            <motion.span layoutId={`${idPrefix}-underline`} className="sv-tab-line" />
          )}
        </button>
      ))}
    </div>
  )
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      className="sv-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.span
        initial={{ width: 0 }}
        animate={{ width: `${percent}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </div>
  )
}

export function Card({
  title,
  action,
  children,
  className = '',
  as: Tag = 'section',
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
}) {
  return (
    <Tag className={`sv-card sv-box ${className}`}>
      {(title || action) && (
        <div className="sv-box-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </Tag>
  )
}

export function EmptyNote({
  title,
  text,
  to,
  cta,
}: {
  title: string
  text: string
  to?: string
  cta?: string
}) {
  return (
    <div className="sv-empty">
      <h3>{title}</h3>
      <p>{text}</p>
      {to && (
        <Link className="sv-btn-outline" to={to}>
          {cta}
        </Link>
      )}
    </div>
  )
}
