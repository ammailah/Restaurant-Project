'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'
import PasswordField from '@/components/PasswordField'

export default function AdminLogin() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post('/auth/login', { username, password })
      router.replace('/admin/orders')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[80svh] max-w-md flex-col justify-center px-5 py-12">
      <p className="kicker">Salty&apos;s</p>
      <h1 className="display mt-3 text-5xl">Kitchen sign in</h1>
      <p className="mt-3 text-base muted">
        Live orders, the menu board and promos. One account, one kitchen.
      </p>
      <form onSubmit={submit} className="admin-panel mt-8 flex flex-col gap-5 p-6 sm:p-8">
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
        <PasswordField label="Password" value={password} onChange={setPassword} />
        {error && <p className="font-semibold text-danger">{error}</p>}
        <button
          type="submit"
          className="admin-btn admin-btn-primary w-full py-3 text-base"
          disabled={busy}
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
