'use client'

import { useState } from 'react'

// Password input with a show/hide toggle. One component everywhere a
// password is typed (admin sign-in, first-run setup).
export default function PasswordField({
  label,
  value,
  onChange,
  autoComplete = 'current-password',
  minLength,
  className = 'admin-input',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  minLength?: number
  className?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <label className="flex flex-col gap-1.5 font-semibold">
      {label}
      <span className="pw-wrap">
        <input
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          className={className}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="pw-eye"
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          onClick={() => setShow(!show)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {show ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 9.3 3.1 11 7a12.8 12.8 0 0 1-2.4 3.4M6.6 6.6A12.6 12.6 0 0 0 1 12c1.7 3.9 6 7 11 7a9.9 9.9 0 0 0 4.4-1" />
                <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
              </>
            ) : (
              <>
                <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </span>
    </label>
  )
}
