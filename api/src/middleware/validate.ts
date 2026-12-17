import type { RequestHandler } from 'express'
import type { ZodTypeAny } from 'zod'

// One validation entry point for every body / query / param. Express 4's
// req.query is a getter, so we shadow it with a writable own property.

export const validateBody =
  (schema: ZodTypeAny): RequestHandler =>
  (req, _res, next) => {
    try {
      req.body = schema.parse(req.body ?? {})
      next()
    } catch (e) {
      next(e)
    }
  }

export const validateQuery =
  (schema: ZodTypeAny): RequestHandler =>
  (req, _res, next) => {
    try {
      const parsed = schema.parse(req.query ?? {})
      Object.defineProperty(req, 'query', { value: parsed, writable: true, configurable: true })
      next()
    } catch (e) {
      next(e)
    }
  }

export const validateParams =
  (schema: ZodTypeAny): RequestHandler =>
  (req, _res, next) => {
    try {
      req.params = schema.parse(req.params ?? {}) as typeof req.params
      next()
    } catch (e) {
      next(e)
    }
  }
