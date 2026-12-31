'use client'

import * as React from 'react'
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Github, Loader2, Mail } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AuthCaptcha, type AuthCaptchaHandle } from '@/components/auth-captcha'
import { AuthShowcaseArt } from '@/components/auth-showcase-art'
import { AuthUseCaseCarousel } from '@/components/auth-use-case-carousel'
import { BrandWordmark } from '@/components/brand-wordmark'
import { SITE_ORIGIN } from '@/lib/site'
import { useTheme } from 'next-themes'
import { normalizeAppearanceTheme, persistSharedAppearance } from '@/lib/appearance'
import { resolveAuthRedirect } from '@/lib/auth-destination'
import { cn } from '@/lib/utils'

type OAuthProvider = 'google' | 'github'
type AuthMode = 'signin' | 'signup'

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.92h5.38a4.6 4.6 0 0 1-2 3.01v2.55h3.24c1.9-1.75 2.98-4.33 2.98-7.41Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.63-2.43l-3.24-2.55c-.9.6-2.05.96-3.39.96-2.61 0-4.83-1.77-5.62-4.14H3.03v2.63A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.38 13.84A6.01 6.01 0 0 1 6.07 12c0-.64.11-1.27.31-1.84V7.53H3.03A10 10 0 0 0 2 12c0 1.61.39 3.14 1.03 4.47l3.35-2.63Z" />
      <path fill="#EA4335" d="M12 6.02c1.47 0 2.79.51 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.97 5.53l3.35 2.63C7.17 7.79 9.39 6.02 12 6.02Z" />
    </svg>
  )
}

const marketingHomeHref = process.env.NEXT_PUBLIC_MARKETING_ORIGIN
  || (process.env.NODE_ENV === 'development' ? '/' : SITE_ORIGIN)

function AuthPageInner() {
  const { setTheme } = useTheme()
  const searchParams = useSearchParams()
  const redirect = resolveAuthRedirect(searchParams.get('redirect'))
  const encodedRedirect = encodeURIComponent(redirect)
  const supabase = React.useMemo(() => createClient(), [])
  const callbackError = searchParams.get('error')
  const invited = searchParams.get('invited') === '1'
  const requestedMode = searchParams.get('mode')
  const defaultMode: AuthMode =
    requestedMode === 'signup'
      ? 'signup'
      : requestedMode === 'signin'
        ? 'signin'
        : invited || redirect.includes('intent=pro')
          ? 'signup'
          : 'signin'

  const [mode, setMode] = React.useState<AuthMode>(defaultMode)
  const [usePassword, setUsePassword] = React.useState(false)
  const [showPasswordText, setShowPasswordText] = React.useState(false)
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [oauthLoading, setOauthLoading] = React.useState<OAuthProvider | null>(null)
  const [sent, setSent] = React.useState(false)
  const [error, setError] = React.useState('')
  const [modeHint, setModeHint] = React.useState<null | { target: AuthMode; message: string; action: string }>(null)
  const [resendSeconds, setResendSeconds] = React.useState(0)
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
  const [captchaResetKey, setCaptchaResetKey] = React.useState(0)
  const captchaRef = React.useRef<AuthCaptchaHandle>(null)

  const hcaptchaSiteKey = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const captchaProvider = hcaptchaSiteKey ? 'hcaptcha' : turnstileSiteKey ? 'turnstile' : null
  const captchaSiteKey = hcaptchaSiteKey || turnstileSiteKey

  React.useEffect(() => {
    const requestedAppearance = normalizeAppearanceTheme(searchParams.get('appearance'))
    if (!requestedAppearance) return
    persistSharedAppearance(requestedAppearance)
    setTheme(requestedAppearance)
  }, [searchParams, setTheme])

  React.useEffect(() => {
    const suggestedEmail = searchParams.get('email')?.trim() || ''
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(suggestedEmail)) {
      setEmail((current) => current || suggestedEmail)
    }
  }, [searchParams])

  React.useEffect(() => {
    if (!callbackError) return
    const messages: Record<string, string> = {
      auth_failed: 'That sign-in link is expired, already used, or was opened in the wrong browser. Request a new link below.',
      invalid_invite: 'That invitation link is not valid. You can still create a free account below.',
      invite_complete: 'That invitation has filled all five spots. You can still create a free account below.',
    }
    setError(messages[callbackError] || 'Sign in could not be completed. Please try again.')
  }, [callbackError])

  React.useEffect(() => {
    if (resendSeconds <= 0) return
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendSeconds])

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setError('')
    setModeHint(null)
    setSent(false)
  }

  const handleEmailSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setModeHint(null)

    if (usePassword && mode === 'signup' && password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }

    setLoading(true)
    const emailRedirectTo = `${window.location.origin}/auth/callback?redirect=${encodedRedirect}`

    try {
      let resolvedToken = captchaToken
      if (captchaProvider && !resolvedToken) {
        resolvedToken = (await captchaRef.current?.execute()) || null
        if (!resolvedToken) {
          setError('Security verification could not complete. Please try again.')
          return
        }
      }

      if (mode === 'signin') {
        if (usePassword) {
          const { error: authError } = await supabase.auth.signInWithPassword({
            email,
            password,
            options: { captchaToken: resolvedToken || undefined },
          })
          if (authError) {
            setError('Email or password was not accepted. Check both fields, switch to a magic link, or create an account.')
            return
          }
          await fetch('/api/early-adopter/activate', { method: 'POST' }).catch(() => undefined)
          window.location.href = redirect
          return
        }

        const { error: authError } = await supabase.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: false,
            emailRedirectTo,
            captchaToken: resolvedToken || undefined,
          },
        })
        if (authError) {
          if (
            /signups not allowed|user not found/i.test(authError.message)
            || (/otp/i.test(authError.message) && !/rate limit|too many requests|security purposes|wait/i.test(authError.message))
          ) {
            setModeHint({
              target: 'signup',
              message: "We couldn't find an account for this email.",
              action: 'Create a free account instead',
            })
            return
          }
          setError('We could not send a sign-in link right now. Wait a moment and try again.')
          return
        }
        setSent(true)
        setResendSeconds(60)
        return
      }

      // Create account mode
      if (usePassword) {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo,
            captchaToken: resolvedToken || undefined,
          },
        })
        if (authError) {
          if (/already registered|already exists/i.test(authError.message)) {
            setModeHint({
              target: 'signin',
              message: 'An account with this email already exists.',
              action: 'Sign in instead',
            })
            return
          }
          setError(authError.message || 'We could not create your account right now. Please try again.')
          return
        }
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setModeHint({
            target: 'signin',
            message: 'An account with this email already exists.',
            action: 'Sign in instead',
          })
          return
        }
        if (data.session) {
          await fetch('/api/early-adopter/activate', { method: 'POST' }).catch(() => undefined)
          window.location.href = redirect
          return
        }
        setSent(true)
        setResendSeconds(60)
        return
      }

      const { error: authError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo,
          captchaToken: resolvedToken || undefined,
        },
      })
      if (authError) {
        setError('We could not send a signup link right now. Wait a moment and try again.')
        return
      }
      setSent(true)
      setResendSeconds(60)
    } finally {
      setLoading(false)
      if (captchaProvider) setCaptchaResetKey((current) => current + 1)
    }
  }

  const handleOAuth = async (provider: OAuthProvider) => {
    setOauthLoading(provider)
    setError('')
    setModeHint(null)
    const providerLabel = provider === 'google' ? 'Google' : 'GitHub'
    try {
      const { data, error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?redirect=${encodedRedirect}`,
          skipBrowserRedirect: true,
        },
      })
      if (authError || !data?.url) {
        setOauthLoading(null)
        setError(`We could not start ${providerLabel} sign-in. You can still continue with email or try again in a moment.`)
        return
      }
      window.location.assign(data.url)
      window.setTimeout(() => {
        setOauthLoading((current) => {
          if (current !== provider) return current
          setError(`${providerLabel} sign-in was blocked in this embedded browser window. Open app.feedbacks.dev/auth in Chrome or Safari, or use email below.`)
          return null
        })
      }, 6000)
    } catch {
      setOauthLoading(null)
      setError(`We could not start ${providerLabel} sign-in. Open app.feedbacks.dev/auth in Chrome or Safari, or use email below.`)
    }
  }

  const submitLabel =
    mode === 'signin'
      ? usePassword
        ? 'Sign in'
        : 'Email me a sign-in link'
      : usePassword
        ? 'Create free account'
        : 'Email me a signup link'

  const submitDisabled =
    loading || oauthLoading !== null || !email.trim() || (usePassword && !password)

  return (
    <main className="auth-shell relative min-h-screen overflow-hidden bg-background">
      <Link
        href={marketingHomeHref}
        className="auth-back-home group absolute left-5 top-5 z-30 inline-flex h-8 items-center gap-1.5 border border-border bg-background px-3 font-mono text-xs text-foreground transition-colors hover:bg-surface-raised sm:left-8 sm:top-8 dark:border-white/20 dark:bg-[#16161A] dark:text-white dark:hover:border-white/40 lg:border-white/25 lg:bg-black/50 lg:text-white lg:backdrop-blur-md lg:hover:border-flamingo lg:hover:bg-black/70 lg:hover:text-flamingo"
      >
        <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
        Back to home
      </Link>

      <div className="relative flex min-h-screen w-full flex-col lg:grid lg:grid-cols-2">
        <section className="relative h-[128px] w-full shrink-0 overflow-hidden border-b border-border lg:hidden dark:border-white/10">
          <AuthShowcaseArt />
          <div className="relative z-10 flex h-full items-end justify-between px-4 pb-3">
            <span className="inline-flex items-center gap-1.5 border border-white/20 bg-black/60 px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-live" />
              Live Signal Stream · 28 MCP Tools
            </span>
          </div>
        </section>

        <section className="auth-story-pane relative hidden min-w-0 overflow-hidden border-r border-border px-10 pb-10 pt-24 text-white lg:flex lg:flex-col dark:border-white/10 xl:px-14">
          <AuthShowcaseArt />
          <div className="relative z-10 mx-auto mt-auto flex w-full max-w-[540px]">
            <AuthUseCaseCarousel displayMode="desktop" />
          </div>
        </section>

        <section className="auth-form-pane relative flex min-w-0 flex-1 flex-col px-5 pb-6 pt-6 sm:px-8 sm:pt-8 lg:justify-center lg:px-12 lg:py-10 xl:px-20">
          <div className="auth-form-wrap mx-auto my-auto w-full max-w-[392px]">
            {/* Clean Editorial Header */}
            <div className="mb-7">
              <div className="mb-8">
                <BrandWordmark className="text-[15px]" markClassName="h-7 w-7" uppercase priority />
              </div>

              {!sent ? (
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="mb-6 flex items-center gap-6 border-b border-border dark:border-white/15"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={cn(
                      '-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors',
                      mode === 'signin'
                        ? 'border-foreground text-foreground dark:border-flamingo dark:text-white'
                        : 'border-transparent text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-200',
                    )}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => switchMode('signup')}
                    className={cn(
                      '-mb-px cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors',
                      mode === 'signup'
                        ? 'border-foreground text-foreground dark:border-flamingo dark:text-white'
                        : 'border-transparent text-muted-foreground hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-200',
                    )}
                  >
                    Create account
                  </button>
                </div>
              ) : null}

              <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.03em] text-foreground dark:text-white">
                {sent
                  ? 'Check your inbox'
                  : mode === 'signin'
                    ? 'Welcome back'
                    : 'Start shipping from signal'}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground dark:text-zinc-400">
                {sent
                  ? `We sent a secure link to ${email}.`
                  : mode === 'signin'
                    ? 'Sign in with Google, GitHub, or your email.'
                    : 'Free for up to 2 projects. No card required.'}
              </p>
              {invited && !sent && (
                <p className="mt-3 border border-flamingo/50 bg-flamingo/15 px-3 py-2 text-xs leading-5 text-foreground dark:text-white">
                  You were invited by another feedbacks.dev user. Their invite qualifies after you verify your email and activate your first project.
                </p>
              )}
            </div>

            {sent ? (
              <div className="space-y-4">
                {error && (
                  <p role="alert" aria-live="assertive" className="border border-destructive/60 bg-destructive/10 px-3.5 py-2.5 text-xs leading-5 text-destructive dark:border-red-400/60 dark:bg-red-500/15 dark:text-red-200">
                    {error}
                  </p>
                )}
                <div className="flex items-start gap-3 border border-border bg-flamingo/15 p-4 dark:border-flamingo/40 dark:bg-flamingo/10">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-flamingo" />
                  <div>
                    <p className="text-sm font-semibold text-foreground dark:text-white">
                      {mode === 'signup' ? 'Verification link sent' : 'Magic link sent'}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground dark:text-zinc-300">
                      Open the newest email in this browser and device. The link expires in 24 hours and can be used once.
                    </p>
                  </div>
                </div>
                <p aria-live="polite" className="sr-only">A secure link was sent to {email}.</p>
                <Button
                  variant="secondary"
                  className="h-11 w-full dark:border-border dark:bg-surface-raised dark:text-foreground dark:hover:bg-surface-overlay"
                  disabled={loading || resendSeconds > 0}
                  onClick={(event) => void handleEmailSubmit(event as unknown as React.FormEvent)}
                >
                  {resendSeconds > 0 ? `Resend available in ${resendSeconds}s` : 'Resend link'}
                </Button>
                <Button
                  variant="outline"
                  className="h-11 w-full dark:border-border dark:text-foreground dark:hover:bg-card"
                  onClick={() => {
                    setSent(false)
                    setEmail('')
                    setPassword('')
                    setModeHint(null)
                  }}
                >
                  Use a different email
                </Button>
              </div>
            ) : (
              <div className="space-y-5">
                {error && (
                  <p role="alert" aria-live="assertive" className="border border-destructive/60 bg-destructive/10 px-3.5 py-2.5 text-xs leading-5 text-destructive dark:border-red-400/60 dark:bg-red-500/15 dark:text-red-200">
                    {error}
                  </p>
                )}

                {modeHint && (
                  <div role="status" className="flex flex-col gap-2 border border-lapis/50 bg-lapis-soft/50 p-3.5 text-xs text-foreground dark:border-[#93B8F8]/50 dark:bg-[#346BCB]/15 dark:text-white">
                    <p className="font-medium leading-5">{modeHint.message}</p>
                    <button
                      type="button"
                      onClick={() => switchMode(modeHint.target)}
                      className="inline-flex w-fit cursor-pointer items-center gap-1.5 font-semibold text-[#2554B0] hover:underline dark:text-[#93B8F8]"
                    >
                      {modeHint.action}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* OAuth Providers */}
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="outline"
                    className="h-11 border-border bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-foreground/40 hover:bg-surface-raised dark:border-border dark:bg-card dark:text-foreground dark:hover:border-foreground/40 dark:hover:bg-surface-raised"
                    type="button"
                    onClick={() => void handleOAuth('google')}
                    disabled={oauthLoading !== null || loading}
                  >
                    {oauthLoading === 'google' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GoogleMark className="mr-2 h-4 w-4" />}
                    Google
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 border-border bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-foreground/40 hover:bg-surface-raised dark:border-border dark:bg-card dark:text-foreground dark:hover:border-foreground/40 dark:hover:bg-surface-raised"
                    type="button"
                    onClick={() => void handleOAuth('github')}
                    disabled={oauthLoading !== null || loading}
                  >
                    {oauthLoading === 'github' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Github className="mr-2 h-4 w-4" />}
                    GitHub
                  </Button>
                </div>

                {/* Minimal Hairline Divider */}
                <div className="flex items-center gap-3">
                  <Separator className="flex-1 dark:bg-white/15" />
                  <span className="text-xs text-muted-foreground dark:text-zinc-400">or</span>
                  <Separator className="flex-1 dark:bg-white/15" />
                </div>

                {/* Unified Email Form */}
                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="email" className="text-xs font-medium text-foreground dark:text-zinc-200">
                        Email address
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setUsePassword((current) => !current)
                          setError('')
                          setModeHint(null)
                        }}
                        className="cursor-pointer text-xs font-medium text-[#2554B0] transition-colors hover:underline dark:text-[#93B8F8]"
                      >
                        {usePassword ? 'Use magic link' : 'Use password'}
                      </button>
                    </div>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        if (modeHint) setModeHint(null)
                      }}
                      className="h-11 border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-foreground dark:border-input dark:bg-surface-soft dark:text-foreground dark:placeholder:text-muted-foreground/70 dark:focus-visible:border-ring"
                      required
                      autoFocus
                    />
                  </div>

                  {usePassword && (
                    <div className="space-y-1.5">
                      <Label htmlFor="password" className="text-xs font-medium text-foreground dark:text-zinc-200">
                        Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPasswordText ? 'text' : 'password'}
                          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                          placeholder={mode === 'signup' ? 'Create a password' : 'Your password'}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          className="h-11 border-border bg-background pr-10 text-foreground placeholder:text-muted-foreground focus-visible:border-foreground dark:border-input dark:bg-surface-soft dark:text-foreground dark:placeholder:text-muted-foreground/70 dark:focus-visible:border-ring"
                          required
                          minLength={mode === 'signup' ? 8 : undefined}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswordText((current) => !current)}
                          aria-label={showPasswordText ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground dark:text-zinc-400 dark:hover:text-white"
                        >
                          {showPasswordText ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {mode === 'signup' && (
                        <p className="text-[11px] text-muted-foreground dark:text-zinc-400">At least 8 characters.</p>
                      )}
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={submitDisabled}
                    className="h-11 w-full bg-[#111111] font-semibold text-white transition-all hover:bg-[#242429] disabled:bg-[#111111]/40 disabled:text-white/90 disabled:opacity-100 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 dark:disabled:bg-white/25 dark:disabled:text-zinc-400"
                  >
                    {loading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : !usePassword ? (
                      <Mail className="mr-2 h-4 w-4" />
                    ) : null}
                    {submitLabel}
                  </Button>
                </form>
              </div>
            )}

            {/* Keep bot verification mounted across sent/resend transitions so Resend always has a live handle. */}
            {captchaProvider && captchaSiteKey && (
              <div className="mt-3">
                <AuthCaptcha
                  ref={captchaRef}
                  invisible
                  provider={captchaProvider}
                  siteKey={captchaSiteKey}
                  resetKey={captchaResetKey}
                  onToken={setCaptchaToken}
                />
              </div>
            )}

            <p className="mt-7 text-center text-[11px] leading-5 text-muted-foreground dark:text-zinc-400">
              By continuing, you agree to our{' '}
              <Link href="/terms" prefetch={false} className="text-foreground/85 underline underline-offset-2 hover:text-foreground dark:text-zinc-200 dark:hover:text-white">Terms</Link>
              {' '}and{' '}
              <Link href="/privacy" prefetch={false} className="text-foreground/85 underline underline-offset-2 hover:text-foreground dark:text-zinc-200 dark:hover:text-white">Privacy Policy</Link>.
              {' '}Need help?{' '}
              <a className="text-foreground/85 underline underline-offset-2 hover:text-foreground dark:text-zinc-200 dark:hover:text-white" href="mailto:pashaseenainc@gmail.com">Contact support</a>.
              {captchaProvider === 'hcaptcha' ? (
                <>
                  <br />
                  Protected by hCaptcha (
                  <a href="https://www.hcaptcha.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground dark:hover:text-white">Privacy</a>
                  {' · '}
                  <a href="https://www.hcaptcha.com/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground dark:hover:text-white">Terms</a>
                  ).
                </>
              ) : null}
            </p>
          </div>

          <div className="mx-auto mt-5 w-full max-w-[440px] pb-4 lg:hidden">
            <AuthUseCaseCarousel compact displayMode="mobile" />
          </div>
        </section>
      </div>
    </main>
  )
}

export default function AuthPage() {
  return <Suspense><AuthPageInner /></Suspense>
}
