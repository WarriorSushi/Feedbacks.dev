'use client'

import * as React from 'react'
import { createClient } from '@/lib/supabase-browser'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/ui/workspace-shell'
import { AlertTriangle, ArrowRight, Bell, Compass, GraduationCap, Loader2, Palette, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import Link from 'next/link'
import { FieldError, FormErrorSummary } from '@/components/ui/field-error'
import { PrivacyChoicesButton } from '@/components/privacy-choices-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { InfoTip } from '@/components/ui/info-tip'

type EmailDeliveryStatus = 'ready' | 'configured' | 'unconfigured' | 'domain_unverified' | 'provider_unavailable'

interface AccountCapabilities {
  emailDeliveryAvailable?: boolean
  emailDeliveryStatus?: EmailDeliveryStatus
  emailSenderDomain?: string | null
  emailAlertsAvailable?: boolean
}

export default function SettingsPage() {
  const supabase = React.useMemo(() => createClient(), [])

  const [email, setEmail] = React.useState('')
  const [displayName, setDisplayName] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [emailNotifications, setEmailNotifications] = React.useState(false)
  const [dailyDigest, setDailyDigest] = React.useState(false)
  const [webhookFailureEmails, setWebhookFailureEmails] = React.useState(true)
  const [billingFailureEmails, setBillingFailureEmails] = React.useState(true)
  const [emailDeliveryAvailable, setEmailDeliveryAvailable] = React.useState(false)
  const [emailDeliveryStatus, setEmailDeliveryStatus] = React.useState<EmailDeliveryStatus>('unconfigured')
  const [emailSenderDomain, setEmailSenderDomain] = React.useState<string | null>(null)
  const [emailAlertsAvailable, setEmailAlertsAvailable] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = React.useState('')
  const [saveState, setSaveState] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [saveError, setSaveError] = React.useState('')
  const [nameError, setNameError] = React.useState('')
  const [deleteError, setDeleteError] = React.useState('')
  const savedValues = React.useRef('')

  const currentValues = JSON.stringify({
    displayName: displayName.trim(),
    emailNotifications,
    dailyDigest,
    webhookFailureEmails,
    billingFailureEmails,
  })
  const hasUnsavedChanges = !loading && currentValues !== savedValues.current

  React.useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const capabilitiesPromise = fetch('/api/account/capabilities', { cache: 'no-store' })
          .then(async (response) => response.ok
            ? await response.json() as AccountCapabilities
            : null)
          .catch(() => null)
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (cancelled) return
        if (user) {
          setEmail(user.email || '')
          setDisplayName(user.user_metadata?.full_name || '')
          const { data: settings } = await supabase
            .from('user_settings')
            .select('notification_settings')
            .eq('user_id', user.id)
            .maybeSingle()

          if (cancelled) return
          const notificationSettings = settings?.notification_settings as {
            email?: boolean
            dailyDigest?: boolean
            webhookFailures?: boolean
            billingFailures?: boolean
          } | undefined
          setEmailNotifications(notificationSettings?.email === true)
          setDailyDigest(notificationSettings?.dailyDigest === true)
          setWebhookFailureEmails(notificationSettings?.webhookFailures !== false)
          setBillingFailureEmails(notificationSettings?.billingFailures !== false)
          savedValues.current = JSON.stringify({
            displayName: (user.user_metadata?.full_name || '').trim(),
            emailNotifications: notificationSettings?.email === true,
            dailyDigest: notificationSettings?.dailyDigest === true,
            webhookFailureEmails: notificationSettings?.webhookFailures !== false,
            billingFailureEmails: notificationSettings?.billingFailures !== false,
          })
        }
        const capabilities = await capabilitiesPromise
        if (cancelled) return
        setEmailDeliveryAvailable(capabilities?.emailDeliveryAvailable === true)
        setEmailDeliveryStatus(capabilities?.emailDeliveryStatus ?? 'provider_unavailable')
        setEmailSenderDomain(capabilities?.emailSenderDomain ?? null)
        const alertsAvailable = capabilities?.emailAlertsAvailable === true
        setEmailAlertsAvailable(alertsAvailable)
        if (!alertsAvailable) {
          setEmailNotifications(false)
          setDailyDigest(false)
          setWebhookFailureEmails(false)
          if (savedValues.current) {
            savedValues.current = JSON.stringify({
              ...JSON.parse(savedValues.current),
              emailNotifications: false,
              dailyDigest: false,
              webhookFailureEmails: false,
            })
          }
        }
      } catch {
        if (!cancelled) {
          setSaveError('Could not load all account settings. Check your connection and refresh.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [supabase])

  const handleDiscardProfile = () => {
    if (!savedValues.current) return
    try {
      const parsed = JSON.parse(savedValues.current) as {
        displayName?: string
        emailNotifications?: boolean
        dailyDigest?: boolean
        webhookFailureEmails?: boolean
        billingFailureEmails?: boolean
      }
      setDisplayName(parsed.displayName || '')
      setEmailNotifications(Boolean(parsed.emailNotifications))
      setDailyDigest(Boolean(parsed.dailyDigest))
      setWebhookFailureEmails(parsed.webhookFailureEmails !== false)
      setBillingFailureEmails(parsed.billingFailureEmails !== false)
      setSaveError('')
      setNameError('')
      setSaveState('idle')
    } catch {
      // Ignore malformed snapshot.
    }
  }

  const handleSaveProfile = async (): Promise<boolean> => {
    setSaveError('')
    setNameError('')
    if (!displayName.trim()) {
      const message = 'Enter a display name.'
      setNameError(message)
      setSaveError('Review the highlighted profile field.')
      setSaveState('error')
      return false
    }
    setSaving(true)
    setSaveState('saving')
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: displayName.trim() },
      })
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const settingsResult = user
        ? await supabase
            .from('user_settings')
            .upsert({
              user_id: user.id,
              notification_settings: {
                email: emailNotifications,
                emailAddress: email || null,
                dailyDigest,
                webhookFailures: webhookFailureEmails,
                billingFailures: billingFailureEmails,
              },
              updated_at: new Date().toISOString(),
            })
        : { error: null }
      if (error || settingsResult.error) {
        const message = error?.message || settingsResult.error?.message || 'Account settings could not be saved. Check your connection and try again.'
        setSaveError(message)
        if (error) setNameError(message)
        setSaveState('error')
        return false
      }
      savedValues.current = currentValues
      setSaveState('saved')
      toast({ title: 'Profile saved' })
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Account settings could not be saved. Check your connection and try again.'
      setSaveError(message)
      setSaveState('error')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      const response = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to delete account')
      }

      await supabase.auth.signOut()
      toast({ title: payload.pending ? 'Account deletion queued' : 'Account deleted', description: payload.message })
      window.location.href = '/auth'
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'The account could not be deleted. Check your connection and try again.')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Skeleton className="h-8 w-40" />
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-20" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-9 w-28" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-28" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-4 w-64" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-24" />
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-9 w-16" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <UnsavedChangesGuard
        isDirty={hasUnsavedChanges}
        saving={saving}
        onSave={handleSaveProfile}
        onDiscard={handleDiscardProfile}
      />
      <PageHeader
        eyebrow="Account & Workspace"
        title="Settings"
        description="Manage your profile, alerts, AI onboarding blueprint, appearance, privacy, and account safety."
        meta={
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <span>Workspace preferences sync across all projects and AI clients</span>
            <InfoTip
              label="Explain Account Settings"
              title="Account-wide defaults"
              description="Profile, appearance, and owner alert rules apply across your entire workspace. Per-project webhooks, Slack, Discord, GitHub, and Linear live inside each project's Integrations tab."
              useCase="Replay the 9-step personalized onboarding below any time you switch your primary coding agent or OS."
            />
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/onboarding"
          className="group flex items-start justify-between gap-3 border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-colors hover:border-lapis/45 hover:bg-lapis-soft/25"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-lapis/30 bg-lapis-soft text-lapis">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground group-hover:text-lapis">Personalized AI &amp; Stack Setup</p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Re-run the 9-step blueprint to tailor your install prompt, widget vibe, and Codex / Claude / Cursor setup.
              </p>
            </div>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
        </Link>

        <Link
          href="/tutorials"
          className="group flex items-start justify-between gap-3 border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-colors hover:border-lapis/45 hover:bg-lapis-soft/25"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-surface-raised text-foreground">
              <GraduationCap className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground group-hover:text-lapis">Interactive Vibe-Coder Tutorials</p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                7 bite-sized walkthroughs covering 2-minute widget setup, MCP agent triage, MRR signals, and public roadmaps.
              </p>
            </div>
          </div>
          <Compass className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-lapis" />
        </Link>
      </div>

      <div className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
        <section className="grid gap-6 p-5 sm:p-6 md:grid-cols-[210px_minmax(0,1fr)]">
          <div>
            <span className="inline-flex h-7 w-7 items-center justify-center border border-lapis/25 bg-lapis-soft text-lapis">
              <UserRound className="h-3.5 w-3.5" />
            </span>
            <h2 className="mt-2 text-sm font-semibold">Profile</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Your display name on public replies and owner activity.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="settings-email">Email</Label>
              <Input id="settings-email" value={email} disabled />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-name">Display name</Label>
              <Input
                id="settings-name"
                value={displayName}
                onChange={(e) => { setDisplayName(e.target.value); setSaveState('idle'); setNameError(''); setSaveError('') }}
                placeholder="Your name"
                maxLength={80}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'settings-name-error' : undefined}
              />
              <FieldError id="settings-name-error">{nameError}</FieldError>
            </div>
          </div>
        </section>

        <section className="grid gap-6 border-t border-border p-5 sm:p-6 md:grid-cols-[210px_minmax(0,1fr)]">
          <div>
            <span className="inline-flex h-7 w-7 items-center justify-center border border-border bg-surface-raised text-foreground">
              <Bell className="h-3.5 w-3.5" />
            </span>
            <div className="mt-2 flex items-center gap-1.5">
              <h2 className="text-sm font-semibold">Notifications</h2>
              <InfoTip
                label="Explain email notifications"
                title="Inbox alerts vs critical billing notices"
                description="Pro unlocks instant new-report emails, daily digests, and webhook circuit-breaker alerts. Critical billing notices stay active on every plan so you are never surprised."
                useCase="Turn on Daily Digest if you prefer one morning summary instead of per-report pings."
              />
            </div>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Choose which alerts reach your inbox.</p>
          </div>
          <div className="space-y-3">
            {!emailAlertsAvailable && (
              <div className="flex items-start justify-between gap-4 border-y bg-surface-raised px-4 py-4 text-sm" role="status">
                <div>
                  <p className="font-semibold text-foreground">Email alerts are a Pro feature.</p>
                  <p className="mt-1 text-muted-foreground">Upgrade to enable instant feedback alerts, daily digests, and integration health emails.</p>
                </div>
                <Button asChild size="sm" className="shrink-0"><Link href="/billing">View Pro</Link></Button>
              </div>
            )}
            {emailAlertsAvailable && !emailDeliveryAvailable && (
              <div className="flex items-start gap-3 border-y border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm" role="status">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>
                  {emailDeliveryStatus === 'domain_unverified' ? (
                    <><strong>Email delivery is paused.</strong> The {emailSenderDomain || 'sending'} domain is not verified in Resend. Your choices are saved. This is unrelated to your plan.</>
                  ) : emailDeliveryStatus === 'provider_unavailable' ? (
                    <><strong>Email delivery could not be validated.</strong> Check the Resend API key and service availability. Your choices are saved. This is unrelated to your plan.</>
                  ) : (
                    <><strong>Email delivery needs configuration.</strong> Your choices are saved, but this deployment cannot send email yet. This is unrelated to your plan.</>
                  )}
                </p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {emailAlertsAvailable
                ? `Pro alerts are active for ${email}.`
                : 'Free accounts collect feedback normally in the inbox, without email alerts.'}
            </p>
            <div className="divide-y border-y bg-surface-raised/60">
              <label className={`flex min-h-14 items-start gap-3 px-4 py-3 text-sm ${emailAlertsAvailable ? '' : 'opacity-60'}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border accent-primary"
                  checked={emailNotifications}
                  onChange={(event) => { setEmailNotifications(event.target.checked); setSaveState('idle') }}
                  disabled={!emailAlertsAvailable}
                />
                <span>
                  <span className="block font-medium text-foreground">Email me when new feedback arrives</span>
                  <span className="text-muted-foreground">
                    Immediate owner alerts for newly submitted feedback. Off by default.
                  </span>
                </span>
              </label>
              <label className={`flex min-h-14 items-start gap-3 px-4 py-3 text-sm ${emailAlertsAvailable ? '' : 'opacity-60'}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border accent-primary"
                  checked={dailyDigest}
                  onChange={(event) => { setDailyDigest(event.target.checked); setSaveState('idle') }}
                  disabled={!emailAlertsAvailable}
                />
                <span>
                  <span className="block font-medium text-foreground">Send a daily feedback digest</span>
                  <span className="text-muted-foreground">
                    A once-per-day summary of new feedback across your projects.
                  </span>
                </span>
              </label>
              <label className={`flex min-h-14 items-start gap-3 px-4 py-3 text-sm ${emailAlertsAvailable ? '' : 'opacity-60'}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border accent-primary"
                  checked={webhookFailureEmails}
                  onChange={(event) => { setWebhookFailureEmails(event.target.checked); setSaveState('idle') }}
                  disabled={!emailAlertsAvailable || !emailNotifications}
                />
                <span>
                  <span className="block font-medium text-foreground">Email me when an integration is auto-disabled</span>
                  <span className="text-muted-foreground">
                    Sends an alert if repeated webhook failures disable an endpoint.
                  </span>
                </span>
              </label>
              <label className="flex min-h-14 items-start gap-3 px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border accent-primary"
                  checked={billingFailureEmails}
                  onChange={(event) => { setBillingFailureEmails(event.target.checked); setSaveState('idle') }}
                />
                <span>
                  <span className="block font-medium text-foreground">Email me when billing needs attention</span>
                  <span className="text-muted-foreground">
                    Essential account notice when a paid subscription needs attention. This is separate from optional Pro alerts.
                  </span>
                </span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/projects">Choose a project</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/billing">View billing</Link>
              </Button>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Bell className="h-3.5 w-3.5" />
              Slack, Discord, GitHub, and webhooks are set up inside each project.
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3 border-t border-t-border bg-surface-raised/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <FormErrorSummary>{saveError}</FormErrorSummary>
            <p
              role={saveState === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={saveState === 'error' ? 'text-sm text-destructive' : hasUnsavedChanges ? 'text-sm font-medium text-foreground' : 'text-sm text-muted-foreground'}
            >
              {saveState === 'saving'
                ? 'Saving profile and notification settings…'
                : saveState === 'saved'
                  ? 'All profile and notification changes saved.'
                  : saveState === 'error'
                    ? 'Changes were not saved. Review the error and retry.'
                    : hasUnsavedChanges
                      ? 'You have unsaved profile or notification changes.'
                      : 'Profile and notification settings are up to date.'}
            </p>
          </div>
          <Button onClick={handleSaveProfile} disabled={saving || !hasUnsavedChanges} className="shrink-0">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save account settings
          </Button>
        </section>

        <section className="grid gap-6 border-t border-border p-5 sm:p-6 md:grid-cols-[210px_minmax(0,1fr)]">
          <div>
            <span className="inline-flex h-7 w-7 items-center justify-center border border-border bg-surface-raised text-foreground">
              <Palette className="h-3.5 w-3.5" />
            </span>
            <div className="mt-2 flex items-center gap-1.5">
              <h2 className="text-sm font-semibold">Appearance</h2>
              <InfoTip
                label="Explain workspace themes"
                title="Warm Editorial Ivory & Airy Graphite-Slate"
                description="Light mode uses warm paper ivory (#ECECE4) to eliminate glare; Dark mode uses airy graphite-slate (#242830) instead of harsh pitch black."
              />
            </div>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Choose light mode, dark mode, or system preference.</p>
          </div>
          <div className="flex items-center">
            <ThemeToggle showLabels />
          </div>
        </section>

        <section className="grid gap-6 border-t border-border p-5 sm:p-6 md:grid-cols-[210px_minmax(0,1fr)]">
          <div>
            <span className="inline-flex h-7 w-7 items-center justify-center border border-border bg-surface-raised text-emerald-700 dark:text-live">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
            <h2 className="mt-2 text-sm font-semibold">Privacy</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Control optional advertising measurement.</p>
          </div>
          <div className="space-y-3">
            <p className="text-sm leading-6 text-muted-foreground">
              Necessary sign-in and security cookies stay active. Optional Google, Meta, and Reddit measurement remains off unless you allow it.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <PrivacyChoicesButton className="inline-flex h-9 items-center justify-center border border-border bg-background px-3 text-sm font-medium transition-colors hover:border-lapis/40 hover:bg-lapis-soft hover:text-foreground" />
              <Button variant="ghost" size="sm" asChild><Link href="/privacy">Read the privacy policy</Link></Button>
            </div>
          </div>
        </section>
      </div>

      <section className="overflow-hidden border border-destructive/50 bg-card">
        <div className="border-b border-destructive/25 bg-destructive/[0.045] px-5 py-4 sm:px-6">
          <h2 className="font-semibold">Delete account</h2>
          <p className="mt-1 text-sm text-muted-foreground">Permanently remove your account and all associated data.</p>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="border-y border-destructive/30 bg-destructive/5 px-4 py-4 text-sm">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" />
              <div className="space-y-1">
                <p className="font-medium text-foreground">This permanently deletes your projects, feedback, private media, public boards, integrations, API keys, updates, and account settings.</p>
                <p className="text-muted-foreground">
                  Queued delivery jobs are discarded, public links stop working, and this cannot be undone. Export anything you need first. If you are on Pro, cancel or downgrade from Billing before deletion.
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="delete-confirmation">Type your email address to confirm</Label>
            <Input
              id="delete-confirmation"
              value={deleteConfirmation}
              onChange={(event) => { setDeleteConfirmation(event.target.value); setDeleteError('') }}
              placeholder={email || 'you@example.com'}
              aria-invalid={Boolean(deleteError)}
              aria-describedby={deleteError ? 'delete-account-error' : undefined}
            />
            <FieldError id="delete-account-error">{deleteError}</FieldError>
          </div>
          <Button
            variant="destructive"
            disabled={deleting || deleteConfirmation !== email}
            onClick={handleDeleteAccount}
          >
            {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete account
          </Button>
        </div>
      </section>
    </div>
  )
}
