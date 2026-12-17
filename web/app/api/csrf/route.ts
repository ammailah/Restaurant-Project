import { issueCsrf, route } from '@saltline/api/http'

export const GET = route({ key: 'csrf' }, async () => ({ token: await issueCsrf() }))
