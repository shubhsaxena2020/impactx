import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Eye, EyeOff, Check, X, CircleAlert } from 'lucide-react'
import { initials } from './data'

export function Avatar({
  name,
  photo,
  size = 72,
}: {
  name: string
  photo?: string
  size?: number
}) {
  return photo ? (
    <img
      className="ob-avatar"
      src={photo}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="ob-avatar ob-avatar-initials"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </span>
  )
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  return children ? (
    <p className="ob-error" id={id} tabIndex={-1}>
      <CircleAlert size={16} aria-hidden="true" />
      <span>{children}</span>
    </p>
  ) : null
}

interface BaseProps {
  id: string
  label: string
  error?: string
  hint?: string
}
export function TextField({
  id,
  label,
  error,
  hint,
  value,
  onChange,
  onBlur,
  onEnter,
  type = 'text',
  autoComplete,
  placeholder,
  required,
  maxLength,
  inputMode,
}: BaseProps & {
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  onEnter?: () => void
  type?: string
  autoComplete?: string
  placeholder?: string
  required?: boolean
  maxLength?: number
  inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'url'
}) {
  return (
    <div className="ob-field">
      <label htmlFor={id}>
        {label}
        {required === false && <span className="ob-optional"> (optional)</span>}
      </label>
      {hint && (
        <p className="ob-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <input
        id={id}
        name={id}
        className="sv-input"
        type={type}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        aria-required={required === false ? undefined : true}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') ||
          undefined
        }
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        onKeyDown={
          onEnter
            ? (e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  onEnter()
                }
              }
            : undefined
        }
      />
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  )
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  autoComplete,
}: Omit<BaseProps, 'hint'> & {
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  placeholder?: string
  autoComplete?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="ob-field">
      <label htmlFor={id}>{label}</label>
      <div className="ob-pw">
        <input
          id={id}
          name={id}
          className="sv-input"
          type={show ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
        />
        <button
          type="button"
          className="ob-pw-toggle"
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  )
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  error,
  placeholder,
  required,
}: BaseProps & {
  value: string
  onChange: (v: string) => void
  options: (string | { value: string; label: string })[]
  placeholder?: string
  required?: boolean
}) {
  return (
    <div className="ob-field">
      <label htmlFor={id}>
        {label}
        {required === false && <span className="ob-optional"> (optional)</span>}
      </label>
      <select
        id={id}
        name={id}
        className="sv-input ob-select"
        value={value}
        aria-required={required === false ? undefined : true}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const v = typeof o === 'string' ? o : o.value
          return (
            <option key={v} value={v}>
              {typeof o === 'string' ? o : o.label}
            </option>
          )
        })}
      </select>
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  )
}

export function TextArea({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  rows = 6,
  maxLength,
  required,
}: BaseProps & {
  value: string
  onChange: (v: string) => void
  rows?: number
  maxLength?: number
  required?: boolean
}) {
  return (
    <div className="ob-field">
      <label htmlFor={id}>
        {label}
        {required === false && <span className="ob-optional"> (optional)</span>}
      </label>
      <textarea
        id={id}
        name={id}
        className="sv-input ob-textarea"
        rows={rows}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') ||
          undefined
        }
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && (
        <p className="ob-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  )
}

export function Check_({
  id,
  checked,
  onChange,
  children,
  error,
}: {
  id: string
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
  error?: string
}) {
  return (
    <div className="ob-check-wrap">
      <label className="ob-check" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          className="ob-check-input"
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="ob-check-box" aria-hidden="true">
          <Check size={16} strokeWidth={3} />
        </span>
        <span>{children}</span>
      </label>
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  )
}

export function ChipToggle({
  on,
  onClick,
  children,
  disabled,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="ob-chip"
      aria-pressed={on}
      disabled={disabled && !on}
      onClick={onClick}
    >
      {on && <Check size={16} aria-hidden="true" />}
      {children}
    </button>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (d && !d.open) d.showModal()
    return () => {
      d?.close()
      // The dialog is removed with its trigger still on the page, so put focus back there.
      if (opener?.isConnected) opener.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="ob-modal"
      aria-labelledby="ob-modal-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="ob-modal-head">
        <h2 id="ob-modal-title">{title}</h2>
        <button type="button" className="ob-icon-btn" aria-label="Close" onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
