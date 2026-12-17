import type { OrderStatus } from '@saltline/shared'

const STYLES: Record<OrderStatus, { label: string; bg: string; fg: string }> = {
  RECEIVED: { label: 'Received', bg: '#E4D3B8', fg: '#5C4A2F' },
  SEEN: { label: 'Seen', bg: '#BFD8E8', fg: '#0F3A52' },
  PREPARING: { label: 'Preparing', bg: '#F2C078', fg: '#5C3D10' },
  READY: { label: 'Ready', bg: '#2E9E5B', fg: '#FFFFFF' },
  COMPLETED: { label: 'Completed', bg: '#0F3A52', fg: '#FAF6EE' },
  CANCELLED: { label: 'Cancelled', bg: '#DD5533', fg: '#FFFFFF' },
}

export default function StatusBadge({ status }: { status: OrderStatus }) {
  const s = STYLES[status]
  return (
    <span
      className="inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider"
      style={{ background: s.bg, color: s.fg }}
    >
      {s.label}
    </span>
  )
}
