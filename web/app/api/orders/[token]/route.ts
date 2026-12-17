import { db } from '@saltline/api/db/client'
import { fullOrderView } from '@saltline/api/lib/orderViews'
import { route } from '@saltline/api/http'

export const GET = route({ key: 'order' }, async ({ params }) =>
  fullOrderView(db, params.token),
)
