import { createHash } from 'node:crypto'
import { after, NextRequest, NextResponse } from 'next/server'
import { buildPublicWidgetConfig, sanitizeProductUpdateCta, type WidgetBootstrapResponse } from '@feedbacks/shared'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getPublicProjectLookup } from '@/lib/project-api-keys'
import { isWidgetRequestOriginAllowed } from '@/lib/origin-allowlist'
import { publicEnv } from '@/lib/public-env'
import { checkRateLimit } from '@/lib/rate-limit'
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

export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: cors }) }

export async function GET(request: NextRequest) {
  const projectKey = request.nextUrl.searchParams.get('projectKey')
  if (!projectKeyValid(projectKey)) return NextResponse.json({ error: 'Invalid project key.' }, { status: 400, headers: cors })
  const rate = await checkRateLimit(request, 'widget-bootstrap-read', 60, 1, projectKey!)
  if (!rate.allowed) return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: { ...cors, 'Retry-After': '60' } })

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
    return NextResponse.json(unavailable, { headers: { ...cors, 'Cache-Control': cache } })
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

  const requestedRuntimeVersion = request.nextUrl.searchParams.get('runtimeVersion')?.trim() || ''
  const runtimeVersion = /^[A-Za-z0-9._+-]{1,64}$/.test(requestedRuntimeVersion) ? requestedRuntimeVersion : null
  after(async () => {
    try {
      const { data: installation } = await admin.from('project_embed_installations').select('last_seen_at').eq('project_id', project.id).maybeSingle()
      if (!installation || Date.now() - new Date(installation.last_seen_at).getTime() > 1000 * 60 * 15) {
        await admin.from('project_embed_installations').upsert({ project_id: project.id, last_seen_at: new Date().toISOString(), runtime_version: runtimeVersion, feedback_enabled: feedback, updates_enabled: updates }, { onConflict: 'project_id' })
      }
    } catch {
      // Installation heartbeat must never affect public bootstrap traffic
    }
  })

  const etag = `"${createHash('sha256').update(JSON.stringify(response)).digest('base64url')}"`
  if (request.headers.get('if-none-match') === etag) return new NextResponse(null, { status: 304, headers: { ...cors, ETag: etag, 'Cache-Control': responseCacheHeader } })
  return NextResponse.json(response, { headers: { ...cors, ETag: etag, 'Cache-Control': responseCacheHeader } })
}
