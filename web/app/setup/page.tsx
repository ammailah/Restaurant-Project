'use client'

import { useEffect, useState } from 'react'

type Phase = 'loading' | 'needs' | 'finished'

// First-run page: creates the single admin account and shows the 2FA secret
// ONCE. Unavailable the moment an admin exists. Purely client-side so it still
// renders while the database is not connected yet.
export default function SetupPage() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [unavailable, setUnavailable] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ username: string; totpUri: string } | null>(null)

  useEffect(() => {
    fetch('/api/setup', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('gone'))))
      .then((d: { needsSetup: boolean }) => setPhase(d.needsSetup ? 'needs' : 'finished'))
      .catch(() => {
        // No response usually means the database is not connected yet.
        setUnavailable(true)
        setPhase('finished')
      })
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    const res = await fetch('/api/setup', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })
    const data = (await res.json().catch(() => ({}))) as {
      error?: { message?: string }
      username?: string
      totpUri?: string
    }
    if (!res.ok || !data.totpUri) {
      setError(data.error?.message ?? 'Something went wrong.')
      setBusy(false)
      return
    }
    setDone({ username: data.username!, totpUri: data.totpUri })
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-4xl font-bold tracking-tight">Salty&rsquo;s setup</h1>

      {phase === 'loading' && <p className="mt-6 opacity-70">Checking&hellip;</p>}

      {phase === 'finished' && !done && (
        <div className="mt-6 space-y-4">
          <p>
            {unavailable
              ? 'Cannot reach the database yet. Connect one first (Vercel → Storage → Neon), then reload this page.'
              : 'This site is already set up.'}
          </p>
          <a className="btn btn-primary inline-block" href="/admin">
            Go to the admin login
          </a>
        </div>
      )}

      {phase === 'needs' && !done && (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <p>
            Choose the admin password (at least 12 characters). You will get a 2FA secret to scan
            next.
          </p>
          <label className="flex flex-col gap-1 text-sm">
            Password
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
            {busy ? 'Setting up…' : 'Create admin account'}
          </button>
        </form>
      )}

      {done && (
        <div className="mt-6 space-y-4">
          <p>
            Account <strong>{done.username}</strong> is ready. Add this secret to your authenticator
            app <strong>now</strong> — it is shown only once:
          </p>
          <p className="break-all rounded-lg bg-black/5 p-3 font-mono text-sm">{done.totpUri}</p>
          <a className="btn btn-primary inline-block" href="/admin">
            Go to the admin login
          </a>
        </div>
      )}
    </main>
  )
}
