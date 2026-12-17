import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/inter'
import './globals.css'
import { CartProvider } from '@/lib/cart'
import Cursor from '@/components/Cursor'
import PromoPopup from '@/components/PromoPopup'

export const metadata: Metadata = {
  title: 'The Salt Line — Seafood, straight off the boat',
  description:
    'Order ahead for pickup from The Salt Line. Grilled fish, chowder and chips, cooked at the harbour.',
}

export const viewport: Viewport = {
  themeColor: '#efe5d4',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="has-cursor">
        <CartProvider>
          {children}
          <PromoPopup />
          <Cursor />
        </CartProvider>
      </body>
    </html>
  )
}
