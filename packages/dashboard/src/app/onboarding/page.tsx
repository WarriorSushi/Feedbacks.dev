import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createServerSupabase, getOwnedProjects, getRequestUser } from '@/lib/supabase-server'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { getProjectPublishableKey } from '@/lib/project-api-keys'
import { publicEnv } from '@/lib/public-env'
import { OnboardingClient } from './onboarding-client'

export const metadata = {
  title: 'Welcome · Personalized Setup | feedbacks.dev',
}

export default async function OnboardingPage() {
  const [supabase, user] = await Promise.all([
    createServerSupabase(),
    getRequestUser(),
  ])

  if (!user) {
    redirect('/auth?redirect=/onboarding')
  }

  const [projects, billingSummary, { data: userSettings }] = await Promise.all([
    getOwnedProjects(user.id),
    getCurrentUserBillingSummary(),
    supabase.from('user_settings').select('preferences').eq('user_id', user.id).maybeSingle(),
  ])

  const prefs =
    userSettings?.preferences && typeof userSettings.preferences === 'object' && !Array.isArray(userSettings.preferences)
      ? (userSettings.preferences as Record<string, unknown>)
      : {}
  const savedOnboarding =
    prefs.onboarding && typeof prefs.onboarding === 'object' && !Array.isArray(prefs.onboarding)
      ? (prefs.onboarding as Record<string, string>)
      : {}

  const activeProject = projects[0]
    ? {
        id: projects[0].id,
        name: projects[0].name,
        publishableKey: getProjectPublishableKey(projects[0].id),
      }
    : null

  const initialName =
    savedOnboarding.displayName ||
    (typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '') ||
    (typeof user.user_metadata?.name === 'string' ? user.user_metadata.name : '') ||
    (user.email ? user.email.split('@')[0] : '')

  const isAlreadyPro = billingSummary?.entitlements.planTier === 'pro'

  return (
    <Suspense fallback={null}>
      <OnboardingClient
        initialName={initialName}
        userEmail={user.email || ''}
        savedOnboarding={savedOnboarding}
        activeProject={activeProject}
        isAlreadyPro={Boolean(isAlreadyPro)}
        appOrigin={publicEnv.NEXT_PUBLIC_APP_ORIGIN}
      />
    </Suspense>
  )
}
