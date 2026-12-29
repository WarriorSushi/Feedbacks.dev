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
import { AuthCaptcha } from '@/components/auth-captcha'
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
  const [emailEngaged, setEmailEngaged] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [oauthLoading, setOauthLoading] = React.useState<OAuthProvider | null>(null)
  const [sent, setSent] = React.useState(false)
  const [error, setError] = React.useState('')
  const [modeHint, setModeHint] = React.useState<null | { target: AuthMode; message: string; action: string }>(null)
  const [resendSeconds, setResendSeconds] = React.useState(0)
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
  const [captchaResetKey, setCaptchaResetKey] = React.useState(0)
  const [showCaptchaPrompt, setShowCaptchaPrompt] = React.useState(false)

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

    if (captchaProvider && !captchaToken) {
      setShowCaptchaPrompt(true)
      setEmailEngaged(true)
      setError('Complete the quick verification check below, then continue.')
      return
    }

    setLoading(true)
    const emailRedirectTo = `${window.location.origin}/auth/callback?redirect=${encodedRedirect}`

    try {
      if (mode === 'signin') {
        if (usePassword) {
          const { error: authError } = await supabase.auth.signInWithPassword({
            email,
            password,
            options: { captchaToken: captchaToken || undefined },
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
            captchaToken: captchaToken || undefined,
          },
        })
        if (authError) {
          if (/signups not allowed|user not found|otp/i.test(authError.message)) {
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
            captchaToken: captchaToken || undefined,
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
          captchaToken: captchaToken || undefined,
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

  const showCaptcha = Boolean(
    captchaProvider && captchaSiteKey && (emailEngaged || email.trim().length > 0 || usePassword || showCaptchaPrompt),
  )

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
        className="auth-back-home group absolute left-5 top-5 z-30 inline-flex h-8 items-center gap-1.5 border border-border bg-background px-3 font-mono text-xs text-foreground transition-colors hover:bg-surface-raised sm:left-8 sm:top-8 lg:border-white/25 lg:bg-black/50 lg:text-white lg:backdrop-blur-md lg:hover:border-flamingo lg:hover:bg-black/70 lg:hover:text-flamingo"
      >
        <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
        Back to home
      </Link>

      <div className="relative grid min-h-screen w-full lg:grid-cols-2">
        <section className="auth-story-pane relative hidden min-w-0 overflow-hidden border-r border-border px-10 pb-10 pt-24 text-white lg:flex lg:flex-col xl:px-14">
          <AuthShowcaseArt />
          <div className="relative z-10 mx-auto mt-auto flex w-full max-w-[540px]">
            <AuthUseCaseCarousel displayMode="desktop" />
          </div>
        </section>

        <section className="auth-form-pane relative flex min-w-0 flex-col px-5 pb-6 pt-20 sm:px-8 sm:pt-20 lg:justify-center lg:px-12 lg:py-8 xl:px-20">
          <div className="auth-form-wrap mx-auto my-auto w-full max-w-[400px]">
            <div className="mb-5">
              <div className="mb-4">
                <BrandWordmark className="text-[15px]" markClassName="h-7 w-7" uppercase priority />
              </div>

              {!sent ? (
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="mb-4 grid grid-cols-2 border border-border bg-surface-soft p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={cn(
                      'h-9 cursor-pointer text-xs font-semibold transition-all',
                      mode === 'signin'
                        ? 'border border-border bg-card text-foreground shadow-sm'
                        : 'border border-transparent text-muted-foreground hover:text-foreground',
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
                      'h-9 cursor-pointer text-xs font-semibold transition-all',
                      mode === 'signup'
                        ? 'border border-border bg-card text-foreground shadow-sm'
                        : 'border border-transparent text-muted-foreground hover:text-foreground',
                    )}
                  >
                    Create account
                  </button>
                </div>
              ) : null}

              <h1 className="font-display text-2xl font-medium tracking-[-0.03em] text-foreground sm:text-[1.75rem]">
                {sent
                  ? 'Check your inbox'
                  : mode === 'signin'
                    ? 'Welcome back'
                    : 'Create your free account'}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                {sent
                  ? `We sent a secure link to ${email}.`
                  : mode === 'signin'
                    ? 'Sign in to your workspace with Google, GitHub, or email.'
                    : 'Start on the Free plan with Google, GitHub, or email.'}
              </p>
              {invited && !sent && (
                <p className="mt-3 border border-border bg-flamingo/20 px-3 py-2 text-xs leading-5 text-foreground">
                  You were invited by another feedbacks.dev user. Their invite qualifies after you verify your email and activate your first project.
                </p>
              )}
            </div>

            {sent ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 border border-border bg-flamingo/15 p-4 shadow-[var(--shadow-card)]">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {mode === 'signup' ? 'Verification link sent' : 'Magic link sent'}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Open the newest email in this browser and device. The link expires in 24 hours and can be used once.
                    </p>
                  </div>
                </div>
                <p aria-live="polite" className="sr-only">A secure link was sent to {email}.</p>
                <Button
                  variant="secondary"
                  className="h-11 w-full"
                  disabled={loading || resendSeconds > 0}
                  onClick={(event) => void handleEmailSubmit(event as unknown as React.FormEvent)}
                >
                  {resendSeconds > 0 ? `Resend available in ${resendSeconds}s` : 'Resend link'}
                </Button>
                <Button
                  variant="outline"
                  className="h-11 w-full"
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
              <div className="space-y-4">
                {error && (
                  <p role="alert" aria-live="assertive" className="border border-destructive/60 bg-destructive/10 px-3.5 py-2.5 text-xs leading-5 text-destructive">
                    {error}
                  </p>
                )}

                {modeHint && (
                  <div role="status" className="flex flex-col gap-2.5 border border-lapis/45 bg-lapis-soft/45 p-3.5 text-xs text-foreground">
                    <p className="font-medium leading-5">{modeHint.message}</p>
                    <button
                      type="button"
                      onClick={() => switchMode(modeHint.target)}
                      className="inline-flex w-fit cursor-pointer items-center gap-1.5 font-semibold text-lapis hover:underline"
                    >
                      {modeHint.action}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="outline"
                    className="h-11 border-border bg-card font-medium hover:border-foreground/35 hover:bg-surface-raised"
                    type="button"
                    onClick={() => void handleOAuth('google')}
                    disabled={oauthLoading !== null || loading}
                  >
                    {oauthLoading === 'google' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GoogleMark className="mr-2 h-4 w-4" />}
                    Google
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 border-border bg-card font-medium hover:border-foreground/35 hover:bg-surface-raised"
                    type="button"
                    onClick={() => void handleOAuth('github')}
                    disabled={oauthLoading !== null || loading}
                  >
                    {oauthLoading === 'github' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Github className="mr-2 h-4 w-4" />}
                    GitHub
                  </Button>
                </div>

                <div className="flex items-center gap-3">
                  <Separator className="flex-1" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                    or continue with email
                  </span>
                  <Separator className="flex-1" />
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="email">Email address</Label>
                      <button
                        type="button"
                        onClick={() => {
                          setUsePassword((current) => !current)
                          setError('')
                          setModeHint(null)
                        }}
                        className="cursor-pointer font-mono text-[11px] font-medium text-lapis hover:underline"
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
                      onFocus={() => setEmailEngaged(true)}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        if (modeHint) setModeHint(null)
                      }}
                      className="h-11"
                      required
                      autoFocus
                    />
                  </div>

                  {usePassword && (
                    <div className="space-y-1.5">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPasswordText ? 'text' : 'password'}
                          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                          placeholder={mode === 'signup' ? 'Create a password' : 'Your password'}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          className="h-11 pr-10"
                          required
                          minLength={mode === 'signup' ? 8 : undefined}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswordText((current) => !current)}
                          aria-label={showPasswordText ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {showPasswordText ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {mode === 'signup' && (
                        <p className="text-[11px] text-muted-foreground">At least 8 characters.</p>
                      )}
                    </div>
                  )}

                  {showCaptcha && captchaProvider && captchaSiteKey && (
                    <div className={cn(showCaptchaPrompt && !captchaToken && 'ring-1 ring-destructive/50')}>
                      <AuthCaptcha
                        provider={captchaProvider}
                        siteKey={captchaSiteKey}
                        resetKey={captchaResetKey}
                        onToken={(token) => {
                          setCaptchaToken(token)
                          if (token) setShowCaptchaPrompt(false)
                        }}
                      />
                    </div>
                  )}

                  <Button
                    className="h-11 w-full font-medium disabled:border disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                    type="submit"
                    disabled={submitDisabled}
                  >
                    {loading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : !usePassword ? (
                      <Mail className="mr-2 h-4 w-4" />
                    ) : null}
                    {submitLabel}
                  </Button>
                </form>

                <p className="pt-1 text-center text-xs text-muted-foreground">
                  {mode === 'signin' ? 'New to feedbacks.dev? ' : 'Already have an account? '}
                  <button
                    type="button"
                    onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                    className="cursor-pointer font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-lapis"
                  >
                    {mode === 'signin' ? 'Create a free account' : 'Sign in'}
                  </button>
                </p>
              </div>
            )}

            <p className="mt-5 text-center text-[11px] leading-5 text-muted-foreground">
              By continuing, you agree to our{' '}
              <Link href="/terms" prefetch={false} className="underline underline-offset-2 hover:text-foreground">Terms</Link>
              {' '}and{' '}
              <Link href="/privacy" prefetch={false} className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
              {' '}Need help?{' '}
              <a className="underline underline-offset-2 hover:text-foreground" href="mailto:pashaseenainc@gmail.com">Contact support</a>.
            </p>
          </div>

          <div className="mx-auto mt-4 w-full max-w-[440px] pb-4 lg:hidden">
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
