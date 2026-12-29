'use client'

import * as React from 'react'
import Script from 'next/script'
import { useTheme } from 'next-themes'

type CaptchaProvider = 'hcaptcha' | 'turnstile'

export type AuthCaptchaHandle = {
  execute: () => Promise<string | null>
}

type CaptchaRenderOptions = {
  sitekey: string
  theme: 'auto' | 'light' | 'dark'
  size?: 'normal' | 'compact' | 'invisible'
  appearance?: 'always' | 'execute' | 'interaction-only'
  execution?: 'render' | 'execute'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
  'chalexpired-callback'?: () => void
  'close-callback'?: () => void
  action?: string
}

type CaptchaApi = {
  render: (container: HTMLElement, options: CaptchaRenderOptions) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
  execute: (widgetId: string, opts?: { async?: boolean }) => Promise<{ response?: string } | void> | void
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

export interface AuthCaptchaProps {
  provider: CaptchaProvider
  siteKey: string
  resetKey: number
  onToken: (token: string | null) => void
  action?: string
  invisible?: boolean
}

export const AuthCaptcha = React.forwardRef<AuthCaptchaHandle, AuthCaptchaProps>(
  function AuthCaptcha(
    {
      provider,
      siteKey,
      resetKey,
      onToken,
      action,
      invisible = false,
    },
    ref,
  ) {
    const hostRef = React.useRef<HTMLDivElement>(null)
    const widgetIdRef = React.useRef<string | null>(null)
    const renderedThemeRef = React.useRef<'auto' | 'light' | 'dark' | null>(null)
    const pendingResolveRef = React.useRef<((token: string | null) => void) | null>(null)
    const [mounted, setMounted] = React.useState(false)
    const [scriptReady, setScriptReady] = React.useState(false)
    const [widgetReady, setWidgetReady] = React.useState(false)
    const { resolvedTheme } = useTheme()
    const captchaTheme: 'auto' | 'light' | 'dark' =
      provider === 'turnstile' ? 'auto' : resolvedTheme === 'dark' ? 'dark' : 'light'

    const getApi = React.useCallback(() => window[provider], [provider])

    const settlePending = React.useCallback((token: string | null) => {
      const resolve = pendingResolveRef.current
      if (resolve) {
        pendingResolveRef.current = null
        resolve(token)
      }
    }, [])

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

      const options: CaptchaRenderOptions = {
        sitekey: siteKey,
        theme: captchaTheme,
        callback: (token) => {
          onToken(token)
          settlePending(token)
        },
        'expired-callback': () => {
          onToken(null)
          settlePending(null)
        },
        'error-callback': () => {
          onToken(null)
          settlePending(null)
        },
        'chalexpired-callback': () => {
          onToken(null)
          settlePending(null)
        },
        'close-callback': () => {
          settlePending(null)
        },
        ...(provider === 'turnstile' && action ? { action } : {}),
        ...(invisible && provider === 'hcaptcha' ? { size: 'invisible' as const } : {}),
        ...(invisible && provider === 'turnstile'
          ? { appearance: 'interaction-only' as const, execution: 'execute' as const }
          : {}),
      }

      widgetIdRef.current = api.render(hostRef.current, options)
      renderedThemeRef.current = captchaTheme
      setWidgetReady(true)
    }, [action, captchaTheme, getApi, invisible, mounted, onToken, provider, settlePending, siteKey])

    React.useImperativeHandle(
      ref,
      () => ({
        execute: async () => {
          // Wait briefly if script/widget is still initializing.
          const waitStart = Date.now()
          while (!widgetIdRef.current && Date.now() - waitStart < 4000) {
            renderWidget()
            if (widgetIdRef.current) break
            await new Promise((resolve) => window.setTimeout(resolve, 100))
          }

          const api = getApi()
          const widgetId = widgetIdRef.current
          if (!api || !widgetId) return null

          return new Promise<string | null>((resolve) => {
            const timeoutId = window.setTimeout(() => {
              if (pendingResolveRef.current === resolve) {
                pendingResolveRef.current = null
                onToken(null)
                resolve(null)
              }
            }, 20_000)
            const wrappedResolve = (token: string | null) => {
              window.clearTimeout(timeoutId)
              resolve(token)
            }
            pendingResolveRef.current = wrappedResolve
            try {
              const maybePromise = api.execute(widgetId, { async: true })
              if (maybePromise && typeof maybePromise.then === 'function') {
                void maybePromise
                  .then((result) => {
                    if (result && typeof result.response === 'string' && result.response) {
                      onToken(result.response)
                      settlePending(result.response)
                    }
                  })
                  .catch(() => {
                    onToken(null)
                    settlePending(null)
                  })
              }
            } catch {
              onToken(null)
              settlePending(null)
            }
          })
        },
      }),
      [getApi, onToken, renderWidget, settlePending],
    )

    const renderCachedScript = React.useCallback(() => {
      window.setTimeout(renderWidget, 200)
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
        settlePending(null)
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
    }, [getApi, settlePending])

    React.useEffect(() => {
      const api = getApi()
      if (api && widgetIdRef.current) {
        try {
          api.reset(widgetIdRef.current)
        } catch {
          // Ignore reset errors if provider is unmounting.
        }
        onToken(null)
      }
    }, [getApi, onToken, resetKey])

    if (invisible) {
      // Keep Turnstile interaction-only containers visible in flow so interactive challenges stay clickable.
      const keepVisible = provider === 'turnstile'
      return (
        <>
          {scriptReady ? (
            <Script src={providerScripts[provider]} strategy="afterInteractive" onReady={renderCachedScript} />
          ) : null}
          <div
            ref={hostRef}
            aria-hidden={!keepVisible}
            className={
              keepVisible
                ? 'flex min-h-0 w-full justify-center'
                : 'pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 overflow-hidden'
            }
          />
        </>
      )
    }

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
  },
)
