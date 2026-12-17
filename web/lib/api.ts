// The ONE API client. Every request goes through here.

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string[]>,
  ) {
    super(message)
  }
}

let csrfToken: string | null = null

async function ensureCsrf(): Promise<string> {
  if (csrfToken) return csrfToken
  const res = await fetch('/api/csrf', { credentials: 'same-origin' })
  if (!res.ok) throw new ApiError(res.status, 'CSRF_ERROR', 'Could not reach the server.')
  csrfToken = ((await res.json()) as { token: string }).token
  return csrfToken
}

async function request<T>(path: string, method: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') headers['x-csrf-token'] = await ensureCsrf()

  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return undefined as T
  const data = (await res.json().catch(() => ({}))) as {
    error?: { code: string; message: string; fields?: Record<string, string[]> }
  }
  if (!res.ok) {
    const e = data.error
    if (e?.code === 'CSRF_INVALID') csrfToken = null // refresh token on next attempt
    throw new ApiError(res.status, e?.code ?? 'ERROR', e?.message ?? 'Something went wrong.', e?.fields)
  }
  return data as T
}

export const api = {
  get: <T,>(path: string) => request<T>(path, 'GET'),
  post: <T,>(path: string, body?: unknown) => request<T>(path, 'POST', body ?? {}),
  patch: <T,>(path: string, body?: unknown) => request<T>(path, 'PATCH', body ?? {}),
  put: <T,>(path: string, body?: unknown) => request<T>(path, 'PUT', body ?? {}),
  del: <T,>(path: string) => request<T>(path, 'DELETE'),
}
