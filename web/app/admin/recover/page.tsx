'use client'

import { FormEvent, useState } from 'react'
import { api, ApiError } from '@/lib/api'

// TEMPORARY first-run account recovery. Delete together with /api/auth/recover.
export default function RecoverPage() {
  const [key, setKey] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/recover', { key, password })
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-4xl font-bold tracking-tight">Account recovery</h1>

      {done ? (
        <div className="mt-6 space-y-4">
          <p>
            Password updated. Sign in at the kitchen with username <strong>admin</strong> and your
            new password.
          </p>
          <a className="btn btn-primary inline-block" href="/admin">
            Go to the admin login
          </a>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <p>Paste the recovery code and choose a new admin password (at least 12 characters).</p>
          <label className="flex flex-col gap-1 text-sm">
            Recovery code
            <input
              required
              className="rounded-lg border border-black/20 px-3 py-2 text-base"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            New password
            <input
              type="password"
              minLength={12}
              required
              autoComplete="new-password"
              className="rounded-lg border border-black/20 px-3 py-2 text-base"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Repeat password
            <input
              type="password"
              minLength={12}
              required
              autoComplete="new-password"
              className="rounded-lg border border-black/20 px-3 py-2 text-base"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          {error && <p className="text-sm font-semibold text-[#c73e1d]">{error}</p>}
          <button className="btn btn-primary self-start" type="submit" disabled={busy}>
            {busy ? 'Updating…' : 'Set new password'}
          </button>
        </form>
      )}
    </main>
  )
}
