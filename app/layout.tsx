import { Analytics } from '@vercel/analytics/next'
import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'Crafters Horizon — Your creative command center',
  description: 'A clearer view of your money, your work, and what comes next.',
  generator: 'v0.app',
  icons: {
    icon: '/crafters-horizon-reversed-2048.png',
    shortcut: '/crafters-horizon-reversed-2048.png',
    apple: '/crafters-horizon-reversed-2048.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#1F5AE0',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background">
      <body className={`${geist.variable} ${geistMono.variable} font-sans antialiased`}>
        <script dangerouslySetInnerHTML={{ __html: `try { var p = JSON.parse(localStorage.getItem('ch_device_preferences') || '{}'); var t = p.theme === 'dark' || p.theme === 'default' ? p.theme : 'system'; document.documentElement.classList.toggle('dark', t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)); } catch (e) { document.documentElement.classList.toggle('dark', matchMedia('(prefers-color-scheme: dark)').matches); }` }} />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
