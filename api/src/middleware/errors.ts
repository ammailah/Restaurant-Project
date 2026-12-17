import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message = 'Request failed',
  ) {
    super(message)
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'Not found.'))
}

/** Express 4 doesn't route async rejections to the error handler on its own. */
export const ah =
  (fn: (req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    fn(req, res).catch(next)
  }

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } })
    return
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some fields need attention.',
        fields: err.flatten().fieldErrors,
      },
    })
    return
  }
  // Anything else: log server-side, never leak internals to the client.
  console.error('Unhandled error:', err instanceof Error ? err.message : err)
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong.' } })
}
