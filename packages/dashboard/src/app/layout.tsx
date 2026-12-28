import '@/lib/env' // validate env vars at startup
import type { Metadata } from 'next'
import { Inter, Silkscreen, Space_Grotesk, Space_Mono } from 'next/font/google'
import { headers } from 'next/headers'
import { cookies } from 'next/headers'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { PublicThemeControl } from '@/components/public-theme-control'
import { AnimatedFavicon } from '@/components/animated-favicon'
import { Toaster } from '@/components/toaster'
import { SITE_ORIGIN } from '@/lib/site'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { MarketingMeasurement } from '@/components/marketing-measurement'
import { Suspense } from 'react'
import { APPEARANCE_COOKIE_NAME, normalizeAppearanceTheme } from '@/lib/appearance'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
})

const spaceMono = Space_Mono({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-space-mono',
  display: 'swap',
})

const silkscreen = Silkscreen({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-pixel',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: {
    default: 'feedbacks.dev | Agent-native feedback engine & Remote MCP',
    template: '%s | feedbacks.dev',
  },
  description: 'Capture bugs with console & network telemetry in a <20KB widget, rank signals by customer MRR, and connect AI agents over Hosted Remote MCP.',
  applicationName: 'feedbacks.dev',
  keywords: [
    'user feedback widget',
    'in-app feedback',
    'product feedback',
    'feature request board',
    'product updates',
    'feedback API',
    'remote mcp',
  ],
  authors: [{ name: 'feedbacks.dev', url: SITE_ORIGIN }],
  creator: 'feedbacks.dev',
  publisher: 'feedbacks.dev',
  icons: {
    icon: [
      { url: '/new_logo_feedbacks.dev.svg?v=3', type: 'image/svg+xml' },
      { url: '/new_logo_feedbacks.dev.png?v=3', type: 'image/png', sizes: '512x512' },
      { url: '/favicon.ico?v=3', sizes: '32x32' },
    ],
    shortcut: [{ url: '/favicon.ico?v=3' }],
    apple: [{ url: '/apple-touch-icon.png?v=3', sizes: '180x180', type: 'image/png' }],
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // A nonce-based CSP only works when Next renders per request and can attach
  // the middleware nonce to framework and hydration scripts.
  const nonce = (await headers()).get('x-nonce') || undefined
  const pathname = (await headers()).get('x-pathname') || '/'
  const sharedAppearance = normalizeAppearanceTheme((await cookies()).get(APPEARANCE_COOKIE_NAME)?.value)
  const showMarketingConsent = pathname === '/' || pathname === '/auth' || pathname.startsWith('/early-access')
  const showSpeedInsights = process.env.VERCEL === '1'
  const appearanceSyncScript = sharedAppearance
    ? `try{localStorage.setItem('theme',${JSON.stringify(sharedAppearance)})}catch{}`
    : ''

  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {appearanceSyncScript ? (
          <script
            nonce={nonce}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: appearanceSyncScript }}
          />
        ) : null}
      </head>
      <body className={`${inter.className} ${inter.variable} ${spaceGrotesk.variable} ${spaceMono.variable} ${silkscreen.variable}`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          themes={['light', 'dark']}
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          {children}
          <AnimatedFavicon />
          <PublicThemeControl />
          <Toaster />
          <Suspense>
            <MarketingMeasurement
              showBanner={showMarketingConsent}
              config={{
                googleTagId: process.env.NEXT_PUBLIC_GOOGLE_TAG_ID,
                googleLeadLabel: process.env.NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL,
                googleSignupLabel: process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL,
                googleProjectCreatedLabel: process.env.NEXT_PUBLIC_GOOGLE_ADS_PROJECT_CREATED_LABEL,
                metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID,
                redditPixelId: process.env.NEXT_PUBLIC_REDDIT_PIXEL_ID,
              }}
            />
          </Suspense>
          {showSpeedInsights ? <SpeedInsights /> : null}
        </ThemeProvider>
      </body>
    </html>
  )
}
