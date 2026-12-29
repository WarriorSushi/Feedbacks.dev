'use client'

import * as React from 'react'
import Script from 'next/script'
import { useTheme } from 'next-themes'

type CaptchaProvider = 'hcaptcha' | 'turnstile'

type CaptchaApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string
      theme: 'auto' | 'light' | 'dark'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
      action?: string
    },
  ) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    hcaptcha?: CaptchaApi
    turnstile?: CaptchaApi
    feedbacksCaptchaReady?: () => void
  }
}

const providerScripts: Record<CaptchaProvider, string> = {
  hcaptcha: 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=feedbacksCaptchaReady',
  turnstile: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=feedbacksCaptchaReady',
}

export function AuthCaptcha({
  provider,
  siteKey,
  resetKey,
  onToken,
  action,
}: {
  provider: CaptchaProvider
  siteKey: string
  resetKey: number
  onToken: (token: string | null) => void
  action?: string
}) {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const widgetIdRef = React.useRef<string | null>(null)
  const renderedThemeRef = React.useRef<'auto' | 'light' | 'dark' | null>(null)
  const [mounted, setMounted] = React.useState(false)
  const [scriptReady, setScriptReady] = React.useState(false)
  const [widgetReady, setWidgetReady] = React.useState(false)
  const { resolvedTheme } = useTheme()
  const captchaTheme: 'auto' | 'light' | 'dark' =
    provider === 'turnstile' ? 'auto' : resolvedTheme === 'dark' ? 'dark' : 'light'

  const getApi = React.useCallback(() => window[provider], [provider])

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const renderWidget = React.useCallback(() => {
    const api = getApi()
    if (!mounted || !api || !hostRef.current) return

    if (widgetIdRef.current && renderedThemeRef.current === captchaTheme) {
      setWidgetReady(true)
      return
    }

    if (widgetIdRef.current) {
      try {
        api.remove(widgetIdRef.current)
      } catch {
        // Ignore stale widget handle during theme switches.
      }
      widgetIdRef.current = null
      hostRef.current.innerHTML = ''
    }

    const options = {
      sitekey: siteKey,
      theme: captchaTheme,
      callback: (token) => onToken(token),
      'expired-callback': () => onToken(null),
      'error-callback': () => onToken(null),
      ...(provider === 'turnstile' && action ? { action } : {}),
    } satisfies Parameters<CaptchaApi['render']>[1]
    widgetIdRef.current = api.render(hostRef.current, options)
    renderedThemeRef.current = captchaTheme
    setWidgetReady(true)
  }, [action, captchaTheme, getApi, mounted, onToken, provider, siteKey])

  const renderCachedScript = React.useCallback(() => {
    // Next can report a cached script as ready just before the provider finishes
    // restoring its global API. The provider onload callback remains the fast path.
    window.setTimeout(renderWidget, 250)
  }, [renderWidget])

  React.useEffect(() => {
    if (!mounted) return
    window.feedbacksCaptchaReady = renderWidget
    setScriptReady(true)
    if (getApi()) {
      renderWidget()
    }
    return () => {
      if (window.feedbacksCaptchaReady === renderWidget) delete window.feedbacksCaptchaReady
    }
  }, [getApi, mounted, renderWidget])

  React.useEffect(() => {
    return () => {
      const api = getApi()
      if (api && widgetIdRef.current) {
        try {
          api.remove(widgetIdRef.current)
        } catch {
          // Ignore teardown errors if provider already unloaded.
        }
      }
      widgetIdRef.current = null
      renderedThemeRef.current = null
    }
  }, [getApi])

  React.useEffect(() => {
    const api = getApi()
    if (api && widgetIdRef.current) {
      api.reset(widgetIdRef.current)
      onToken(null)
    }
  }, [getApi, onToken, resetKey])

  return (
    <div className="relative flex min-h-[78px] w-full items-center justify-center overflow-hidden border border-border bg-surface-soft/60 px-2 py-2">
      {scriptReady ? <Script src={providerScripts[provider]} strategy="afterInteractive" onReady={renderCachedScript} /> : null}
      {!widgetReady ? (
        <div
          aria-live="polite"
          className="flex h-[62px] w-full items-center justify-center gap-2 px-3 font-mono text-[11px] text-muted-foreground"
        >
          <span className="h-2 w-2 animate-pulse bg-flamingo" aria-hidden="true" />
          <span>Loading verification check...</span>
        </div>
      ) : null}
      <div
        ref={hostRef}
        className={widgetReady ? 'flex min-h-[62px] w-full items-center justify-center' : 'sr-only'}
      />
    </div>
  )
}
