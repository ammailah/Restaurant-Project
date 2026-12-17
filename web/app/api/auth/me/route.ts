import { route } from '@saltline/api/http'

export const GET = route({ key: 'me', auth: true }, async ({ admin }) => ({
  username: admin!.username,
}))
