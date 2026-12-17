import OrderClient from './OrderClient'

// The order lives at an unguessable token URL — no sequential ids, no history.
export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <OrderClient token={token} />
}
