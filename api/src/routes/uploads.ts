import { Router } from 'express'
import path from 'path'
import { UPLOAD_DIR, UPLOAD_NAME_RE } from '../lib/images'
import { ApiError } from '../middleware/errors'

// Menu images: strict filename allowlist + nosniff; files live outside the web root.
export default function uploadRoutes() {
  const r = Router()

  r.get('/uploads/:filename', (req, res, next) => {
    const name = req.params.filename
    if (!UPLOAD_NAME_RE.test(name)) return next(new ApiError(404, 'NOT_FOUND', 'Not found.'))
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Type', 'image/jpeg')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.sendFile(path.join(UPLOAD_DIR, name), { dotfiles: 'deny' }, (err) => {
      if (err) next(new ApiError(404, 'NOT_FOUND', 'Not found.'))
    })
  })

  return r
}
