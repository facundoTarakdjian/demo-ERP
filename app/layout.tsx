import { Inter, Inter_Tight } from 'next/font/google'
import './globals.css'
import type { Metadata } from 'next'
import DemoGate from '@/components/layout/DemoGate'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-inter-tight',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL('https://demo.cognis.app'),
  title: 'Cognis Analytics · Demo',
  description: 'Demo de analytics para distribuidoras — datos ficticios',
  robots: { index: false, follow: false },
  openGraph: {
    title: 'Cognis Analytics · Demo',
    description: 'Business intelligence para pymes de Argentina, Uruguay y Colombia',
    images: ['/og.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const t = localStorage.getItem('cognis-theme');
            if (t) document.documentElement.dataset.theme = t;
          } catch(e) {}
        `}} />
      </head>
      <body className={[inter.variable, interTight.variable].join(' ')}>
        <DemoGate>{children}</DemoGate>
      </body>
    </html>
  )
}
