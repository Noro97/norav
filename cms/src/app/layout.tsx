import type { Metadata, Viewport } from 'next'
import './globals.css'

// Rendered per request so Next can put the middleware's nonce on its scripts:
// a page built ahead of time has no nonce, and the policy would block it.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'norav CMS',
  description: 'Content management for norav.dev',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0F131E',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
