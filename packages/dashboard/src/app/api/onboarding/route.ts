import { NextRequest, NextResponse } from 'next/server'
import { WIDGET_STYLE_PRESETS, mergeOwnerEditableWidgetConfig, type SavedWidgetConfig, type WidgetStylePreset } from '@feedbacks/shared'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import { invalidateWidgetBootstrapCache } from '@/lib/widget-bootstrap-cache'

export interface OnboardingProfilePayload {
  displayName?: string
  discoverySource?: string
  builderPersona?: string
  primaryStack?: string
  primaryAiTool?: string
  topPainPoint?: string
  selectedStylePreset?: string
  projectId?: string
  completed?: boolean
}

function cleanField(value: unknown, max = 80): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rate = await checkRateLimit(request, 'onboarding-save', 30, 1, user.id)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const bodyResult = await readJsonBody<Record<string, unknown>>(request)
  if (!bodyResult.ok) return bodyResult.response
  const body = bodyResult.data as OnboardingProfilePayload

  const displayName = cleanField(body.displayName, 80)
  const discoverySource = cleanField(body.discoverySource, 64)
  const builderPersona = cleanField(body.builderPersona, 64)
  const primaryStack = cleanField(body.primaryStack, 64)
  const primaryAiTool = cleanField(body.primaryAiTool, 64)
  const topPainPoint = cleanField(body.topPainPoint, 120)
  const selectedStylePreset =
    typeof body.selectedStylePreset === 'string' &&
    WIDGET_STYLE_PRESETS.some((p) => p.id === body.selectedStylePreset)
      ? (body.selectedStylePreset as WidgetStylePreset)
      : undefined

  const admin = await createAdminSupabase()
  const now = new Date().toISOString()

  if (displayName) {
    await supabase.auth.updateUser({
      data: { full_name: displayName },
    })
  }

  const { data: existingSettings } = await admin
    .from('user_settings')
    .select('preferences')
    .eq('user_id', user.id)
    .maybeSingle()

  const prevPrefs =
    existingSettings?.preferences &&
    typeof existingSettings.preferences === 'object' &&
    !Array.isArray(existingSettings.preferences)
      ? (existingSettings.preferences as Record<string, unknown>)
      : {}

  const prevOnboarding =
    prevPrefs.onboarding && typeof prevPrefs.onboarding === 'object' && !Array.isArray(prevPrefs.onboarding)
      ? (prevPrefs.onboarding as Record<string, unknown>)
      : {}

  const nextOnboarding: Record<string, unknown> = {
    ...prevOnboarding,
    ...(displayName ? { displayName } : {}),
    ...(discoverySource ? { discoverySource } : {}),
    ...(builderPersona ? { builderPersona } : {}),
    ...(primaryStack ? { primaryStack } : {}),
    ...(primaryAiTool ? { primaryAiTool } : {}),
    ...(topPainPoint ? { topPainPoint } : {}),
    ...(selectedStylePreset ? { selectedStylePreset } : {}),
    updatedAt: now,
    ...(body.completed ? { completedAt: prevOnboarding.completedAt || now } : {}),
  }

  const nextPreferences = {
    ...prevPrefs,
    onboarding: nextOnboarding,
    ...(body.completed ? { onboardingCompletedAt: prevPrefs.onboardingCompletedAt || now } : {}),
  }

  await admin.from('user_settings').upsert(
    {
      user_id: user.id,
      preferences: nextPreferences,
      updated_at: now,
    },
    { onConflict: 'user_id' },
  )

  // Optionally apply the user's chosen widget style preset directly to their selected project
  if (selectedStylePreset && typeof body.projectId === 'string' && body.projectId.trim()) {
    const { data: proj } = await admin
      .from('projects')
      .select('id, settings, plan_frozen_at')
      .eq('id', body.projectId.trim())
      .eq('owner_user_id', user.id)
      .maybeSingle()

    if (proj && !proj.plan_frozen_at) {
      const prevSettings =
        proj.settings && typeof proj.settings === 'object' && !Array.isArray(proj.settings)
          ? (proj.settings as Record<string, unknown>)
          : {}
      const currentWidget = (prevSettings.widget_config || {}) as SavedWidgetConfig
      const mergedWidget = mergeOwnerEditableWidgetConfig(currentWidget, {
        ...currentWidget,
        stylePreset: selectedStylePreset,
      })
      await admin
        .from('projects')
        .update({
          settings: { ...prevSettings, widget_config: mergedWidget },
          updated_at: now,
        })
        .eq('id', proj.id)
      invalidateWidgetBootstrapCache({ projectId: proj.id })
    }
  }

  return NextResponse.json({
    saved: true,
    onboarding: nextOnboarding,
  })
}
