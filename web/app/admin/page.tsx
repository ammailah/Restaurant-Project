'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'

// Two steps: password, then the mandatory TOTP code.
export default function AdminLogin() {
  const router = useRouter()
  const [step, setStep] = useState<'password' | 'totp'>('password')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [ticket, setTicket] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ ticket: string }>('/auth/login', { username, password })
      setTicket(res.ticket)
      setStep('totp')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post('/auth/login/totp', { ticket, code })
      router.replace('/admin/orders')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md pt-12">
      <p className="kicker">Salty&apos;s</p>
      <h1 className="display mt-3 text-5xl">Kitchen sign in</h1>
      {step === 'password' ? (
        <form onSubmit={submitPassword} className="admin-panel mt-8 flex flex-col gap-4 p-7">
          <label className="flex flex-col gap-1.5 font-semibold">
            Username
            <input
              className="admin-input"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5 font-semibold">
            Password
            <input
              className="admin-input"
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="font-semibold text-danger">{error}</p>}
          <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      ) : (
        <form onSubmit={submitCode} className="admin-panel mt-8 flex flex-col gap-4 p-7">
          <label className="flex flex-col gap-1.5 font-semibold">
            Authenticator code
            <input
              className="admin-input text-center text-2xl tracking-[0.4em]"
              required
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          {error && <p className="font-semibold text-danger">{error}</p>}
          <button type="submit" className="admin-btn admin-btn-primary" disabled={busy || code.length !== 6}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      )}
    </div>
  )
}
