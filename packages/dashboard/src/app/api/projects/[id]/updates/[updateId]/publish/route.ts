import { after, NextRequest, NextResponse } from 'next/server'
import { sanitizeProductUpdateInput } from '@feedbacks/shared'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { getProductUpdateEntitlements } from '@/lib/product-update-entitlements'
import { OWNER_PRODUCT_UPDATE_COLUMNS } from '@/lib/product-update-service'
import { recordActivationMilestone } from '@/lib/activation-milestones'
import { broadcastPublishedReleaseNote } from '@/lib/changelog-broadcast'
import { readJsonBody } from '@/lib/api-request'
import { invalidateWidgetBootstrapCache } from '@/lib/widget-bootstrap-cache'
import {
  editConflictResponse,
  formatVersionEtag,
  parseMutationVersion,
} from '@/lib/optimistic-concurrency'

const headers = { 'Cache-Control': 'no-store' }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; updateId: string }> }) {
  const { id, updateId } = await params; const auth = await getAuthedUserAndProject(id); if ('error' in auth) return auth.error
  if (auth.project.plan_frozen_at) {
    return NextResponse.json({ code: 'project_frozen', error: 'This project is frozen while your workspace exceeds the Free project limit. Upgrade to Pro or remove an excess project before publishing updates.' }, { status: 403, headers })
  }
  const bodyResult = await readJsonBody(request, { allowEmpty: true })
  if (!bodyResult.ok) return bodyResult.response
  const body: unknown = bodyResult.data
  const { data: update } = await auth.admin.from('product_updates').select(OWNER_PRODUCT_UPDATE_COLUMNS).eq('project_id', id).eq('id', updateId).maybeSingle()
  if (!update) return NextResponse.json({ error: 'Update not found.' }, { status: 404, headers })
  if (update.status === 'archived') {
    return NextResponse.json({ error: 'Archived release notes cannot be published directly. Restore or duplicate as a draft first.' }, { status: 400, headers })
  }
  const expectedVersion = parseMutationVersion(request.headers)
  if (!expectedVersion) return NextResponse.json(
    { code: 'PRECONDITION_REQUIRED', error: 'Reload this update before publishing it.' },
    { status: 428, headers: { ...headers, ETag: formatVersionEtag(update.updated_at) } },
  )
  if (expectedVersion !== update.updated_at) return NextResponse.json(
    editConflictResponse(update.updated_at),
    { status: 409, headers: { ...headers, ETag: formatVersionEtag(update.updated_at) } },
  )
  const validation = sanitizeProductUpdateInput({
    versionLabel: update.version_label,
    title: update.title,
    summary: update.summary,
    highlights: update.highlights,
    ctaLabel: update.cta_label,
    ctaUrl: update.cta_url,
    ctas: update.ctas,
    ...(typeof update.published_at === 'string' ? { publishedAt: update.published_at } : {}),
    ...(typeof update.expires_at === 'string' ? { expiresAt: update.expires_at } : {}),
    ...(typeof update.image_alt_text === 'string' ? { imageAltText: update.image_alt_text } : {}),
    ...(body && typeof body === 'object' ? body : {}),
  }, { requirePublishFields: true })
  if (Object.keys(validation.errors).length) return NextResponse.json({ errors: validation.errors }, { status: 400, headers })
  const entitlements = await getProductUpdateEntitlements(auth.user.id)
  const { data, error } = await auth.admin.rpc('publish_product_update', {
    p_project_id: id, p_update_id: updateId, p_published_at: validation.data.publishedAt || null, p_expires_at: validation.data.expiresAt || null,
    p_active_limit: entitlements.productUpdateActiveLimit, p_allow_scheduling: entitlements.productUpdateScheduling,
    p_expected_updated_at: expectedVersion,
  })
  if (error?.message?.includes('version conflict')) {
    const { data: latest } = await auth.admin.from('product_updates').select('updated_at').eq('project_id', id).eq('id', updateId).maybeSingle()
    const currentVersion = latest?.updated_at || update.updated_at
    return NextResponse.json(editConflictResponse(currentVersion), {
      status: 409,
      headers: { ...headers, ETag: formatVersionEtag(currentVersion) },
    })
  }
  if (error || !data) return NextResponse.json({ error: error?.message?.includes('limit') ? 'Live update limit reached.' : 'Unable to publish update.' }, { status: 403, headers })
  invalidateWidgetBootstrapCache({ projectId: id })
  const notifySubscribers = Boolean(body && typeof body === 'object' && (body as { notifySubscribers?: unknown }).notifySubscribers === true)
  after(async () => {
    await recordActivationMilestone({ projectId: id, userId: auth.user.id, eventName: 'updates_first_published', admin: auth.admin })
    if (notifySubscribers) {
      await broadcastPublishedReleaseNote({
        admin: auth.admin,
        projectId: id,
        projectName: auth.project.name,
        ownerUserId: auth.user.id,
        updateId,
      })
    }
  })
  return NextResponse.json({ update: data, broadcastScheduled: notifySubscribers }, { headers: { ...headers, ETag: formatVersionEtag(data.updated_at) } })
}
