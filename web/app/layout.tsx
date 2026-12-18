import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/inter'
import './globals.css'
import { CartProvider } from '@/lib/cart'
import PromoPopup from '@/components/PromoPopup'

export const metadata: Metadata = {
  title: "Salty's — Burgers, Broast & Fries",
  description:
    "Order ahead for pickup from Salty's. Big burgers, crispy broast, loaded fries and cold shakes — pay in cash at the counter.",
}

export const viewport: Viewport = {
  themeColor: '#efe5d4',
  width: 'device-width',
  initialScale: 1,
}

// Per-request rendering so the CSP nonce in middleware.ts matches the scripts
// Next emits (prerendered pages cache HTML whose scripts carry no nonce).
export const dynamic = 'force-dynamic'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CartProvider>
          {children}
          <PromoPopup />
        </CartProvider>
      </body>
    </html>
  )
}
