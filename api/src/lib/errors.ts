import { z, ZodError, type ZodType } from 'zod'

// Shared error shape: { error: { code, message, fields? } } — the web client
// reads it verbatim. Kept framework-free so scripts can import it too.

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message = 'Request failed.',
  ) {
    super(message)
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function errorResponse(e: unknown): Response {
  if (e instanceof ApiError) return json({ error: { code: e.code, message: e.message } }, e.status)
  if (e instanceof ZodError) {
    const fields: Record<string, string[]> = {}
    for (const i of e.issues) (fields[i.path.join('.') || '_'] ??= []).push(i.message)
    return json({ error: { code: 'INVALID', message: 'Some fields need attention.', fields } }, 400)
  }
  console.error('unhandled error:', e)
  return json({ error: { code: 'INTERNAL', message: 'Something went wrong.' } }, 500)
}

export async function body<T extends ZodType>(req: Request, schema: T) {
  return schema.parse(await req.json().catch(() => null))
}

export const idParam = z.object({ id: z.string().uuid() })
