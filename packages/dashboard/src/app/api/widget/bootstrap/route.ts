import { createHash } from 'node:crypto'
import { after, NextRequest, NextResponse } from 'next/server'
import { buildPublicWidgetConfig, sanitizeProductUpdateCta, type WidgetBootstrapResponse } from '@feedbacks/shared'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getPublicProjectLookup } from '@/lib/project-api-keys'
import { isWidgetRequestOriginAllowed } from '@/lib/origin-allowlist'
import { publicEnv } from '@/lib/public-env'
import { checkInMemoryRateLimit } from '@/lib/rate-limit'
import {
  DEFAULT_BOOTSTRAP_CACHE_TTL_MS,
  UNAVAILABLE_BOOTSTRAP_CACHE_TTL_MS,
  getCachedWidgetBootstrap,
  markInstallHeartbeatRecorded,
  setCachedWidgetBootstrap,
  shouldRecordInstallHeartbeat,
} from '@/lib/widget-bootstrap-cache'
import {
  PUBLIC_PRODUCT_UPDATE_COLUMNS,
  PUBLIC_PRODUCT_UPDATE_SETTINGS_COLUMNS,
  isProductUpdateResponseBounded,
  mapProductUpdate,
  mapProductUpdateSettings,
  publicImageUrl,
} from '@/lib/product-update-service'
import type { Project } from '@/lib/types'
import { getUserEntitlementsOnly } from '@/lib/billing'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin, Referer' }
const cache = 'public, max-age=60, stale-while-revalidate=300'
const restrictedCache = 'private, no-store'
const projectKeyValid = (value: string | null) => Boolean(value && value.length <= 200 && /^[A-Za-z0-9_-]+$/.test(value))

function scheduleInstallHeartbeat(
  projectId: string,
  runtimeVersion: string | null,
  feedback: boolean,
  updates: boolean,
) {
  if (!shouldRecordInstallHeartbeat(projectId)) return
  markInstallHeartbeatRecorded(projectId)
  after(async () => {
    try {
      const admin = await createAdminSupabase()
      const { data: installation } = await admin.from('project_embed_installations').select('last_seen_at').eq('project_id', projectId).maybeSingle()
      if (!installation || Date.now() - new Date(installation.last_seen_at).getTime() > 1000 * 60 * 15) {
        await admin.from('project_embed_installations').upsert({ project_id: projectId, last_seen_at: new Date().toISOString(), runtime_version: runtimeVersion, feedback_enabled: feedback, updates_enabled: updates }, { onConflict: 'project_id' })
      }
    } catch {
      // Installation heartbeat must never affect public bootstrap traffic
    }
  })
}

export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: cors }) }

export async function GET(request: NextRequest) {
  const projectKey = request.nextUrl.searchParams.get('projectKey')
  if (!projectKeyValid(projectKey)) return NextResponse.json({ error: 'Invalid project key.' }, { status: 400, headers: cors })
  const rate = checkInMemoryRateLimit(request, 'widget-bootstrap-read', 300, 60, projectKey!)
  if (!rate.allowed) return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: { ...cors, 'Retry-After': '60' } })

  const requestedRuntimeVersion = request.nextUrl.searchParams.get('runtimeVersion')?.trim() || ''
  const runtimeVersion = /^[A-Za-z0-9._+-]{1,64}$/.test(requestedRuntimeVersion) ? requestedRuntimeVersion : null
  const ifNoneMatch = request.headers.get('if-none-match')

  const cached = getCachedWidgetBootstrap(projectKey!)
  if (cached) {
    if (
      cached.projectId
      && !isWidgetRequestOriginAllowed(request, cached.originRestriction, { trustedOrigins: [publicEnv.NEXT_PUBLIC_APP_ORIGIN] })
    ) {
      return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers: cors })
    }
    if (cached.projectId) {
      scheduleInstallHeartbeat(cached.projectId, runtimeVersion, cached.feedback, cached.updates)
    }
    if (ifNoneMatch === cached.etag) {
      return new NextResponse(null, { status: 304, headers: { ...cors, ETag: cached.etag, 'Cache-Control': cached.responseCacheHeader } })
    }
    return NextResponse.json(cached.response, { headers: { ...cors, ETag: cached.etag, 'Cache-Control': cached.responseCacheHeader } })
  }

  const admin = await createAdminSupabase()
  const lookup = await getPublicProjectLookup(projectKey!)
  if (!lookup) return NextResponse.json({ error: 'Invalid project key.' }, { status: 400, headers: cors })
  const { data: project, error: projectError } = await admin.from('projects').select('id,settings,owner_user_id,plan_frozen_at').eq(lookup.column, lookup.value).maybeSingle()
  if (projectError) return NextResponse.json({ error: 'Bootstrap temporarily unavailable.' }, { status: 503, headers: cors })
  if (!project) {
    const unavailable: WidgetBootstrapResponse = {
      configVersion: 2,
      modules: { feedback: false, updates: false },
      feedbackConfig: { ...buildPublicWidgetConfig(projectKey!, {}, { appOrigin: publicEnv.NEXT_PUBLIC_APP_ORIGIN }), showPoweredBy: true },
    }
    const unavailableEtag = `"${createHash('sha256').update(JSON.stringify(unavailable)).digest('base64url')}"`
    setCachedWidgetBootstrap(
      projectKey!,
      {
        projectId: null,
        ownerUserId: null,
        originRestriction: null,
        response: unavailable,
        etag: unavailableEtag,
        responseCacheHeader: cache,
        feedback: false,
        updates: false,
      },
      { ttlMs: UNAVAILABLE_BOOTSTRAP_CACHE_TTL_MS },
    )
    if (ifNoneMatch === unavailableEtag) {
      return new NextResponse(null, { status: 304, headers: { ...cors, ETag: unavailableEtag, 'Cache-Control': cache } })
    }
    return NextResponse.json(unavailable, { headers: { ...cors, ETag: unavailableEtag, 'Cache-Control': cache } })
  }
  const originRestriction = (project as Project).settings?.widget_origin_restriction
  if (!isWidgetRequestOriginAllowed(request, originRestriction, { trustedOrigins: [publicEnv.NEXT_PUBLIC_APP_ORIGIN] })) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers: cors })
  const responseCacheHeader = originRestriction?.enabled ? restrictedCache : cache

  const [billing, { data: updateSettings, error: updateSettingsError }] = await Promise.all([
    getUserEntitlementsOnly(project.owner_user_id),
    admin.from('product_update_settings').select(PUBLIC_PRODUCT_UPDATE_SETTINGS_COLUMNS).eq('project_id', project.id).maybeSingle(),
  ])
  const projectFrozen = Boolean(project.plan_frozen_at)
  if (updateSettingsError) return NextResponse.json({ error: 'Bootstrap temporarily unavailable.' }, { status: 503, headers: cors })
  const feedback = !projectFrozen && (project as Project).settings?.widget_config?.feedbackEnabled !== false
  const updates = !projectFrozen && updateSettings?.enabled === true
  const rawPublicConfig = {
    ...buildPublicWidgetConfig(
      projectKey!,
      (project as Project).settings?.widget_config,
      {
        appOrigin: publicEnv.NEXT_PUBLIC_APP_ORIGIN,
      },
    ),
    apiUrl: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/api/feedback`,
  }
  // Support Managed hCaptcha out of the box when enabled without a customer-supplied site key.
  if (
    rawPublicConfig.requireCaptcha
    && rawPublicConfig.captchaProvider === 'hcaptcha'
    && !rawPublicConfig.hcaptchaSiteKey
    && process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY?.trim()
  ) {
    rawPublicConfig.hcaptchaSiteKey = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY.trim()
  }

  const response: WidgetBootstrapResponse = {
    configVersion: 2,
    modules: { feedback, updates },
    feedbackConfig: {
      ...rawPublicConfig,
      showPoweredBy: !billing.entitlements.customBranding,
    },
  }
  if (updates) {
    const now = new Date().toISOString()
    const publicUpdateLimit = billing.entitlements.productUpdateActiveLimit ?? 20
    const { data, error } = await admin.from('product_updates').select(PUBLIC_PRODUCT_UPDATE_COLUMNS).eq('project_id', project.id).eq('status', 'published').eq('is_enabled', true).lte('published_at', now).or(`expires_at.is.null,expires_at.gt.${now}`).order('published_at', { ascending: false }).order('id', { ascending: false }).limit(publicUpdateLimit)
    if (error) return NextResponse.json({ error: 'Bootstrap temporarily unavailable.' }, { status: 503, headers: cors })
    response.updates = { settings: { ...mapProductUpdateSettings(updateSettings), showPoweredBy: !billing.entitlements.customBranding }, updates: (data || []).map((row) => mapProductUpdate(row, publicImageUrl(admin, row.image_path))).filter((update) => !update.ctaUrl || Boolean(sanitizeProductUpdateCta(update.ctaUrl))) }
  }
  if (!isProductUpdateResponseBounded(response)) return NextResponse.json({ error: 'Response too large.' }, { status: 500, headers: cors })

  const etag = `"${createHash('sha256').update(JSON.stringify(response)).digest('base64url')}"`
  setCachedWidgetBootstrap(
    projectKey!,
    {
      projectId: project.id,
      ownerUserId: project.owner_user_id,
      originRestriction: originRestriction ?? null,
      response,
      etag,
      responseCacheHeader,
      feedback,
      updates,
    },
    { ttlMs: DEFAULT_BOOTSTRAP_CACHE_TTL_MS },
  )

  scheduleInstallHeartbeat(project.id, runtimeVersion, feedback, updates)

  if (ifNoneMatch === etag) return new NextResponse(null, { status: 304, headers: { ...cors, ETag: etag, 'Cache-Control': responseCacheHeader } })
  return NextResponse.json(response, { headers: { ...cors, ETag: etag, 'Cache-Control': responseCacheHeader } })
}
