import { NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { checkRateLimit } from '@/lib/rate-limit'
import { invalidateWidgetBootstrapCache } from '@/lib/widget-bootstrap-cache'
import { PROJECT_API_SCOPES } from '@feedbacks/shared'
import {
  generateProjectApiKey,
  getProjectApiKeyLastFour,
  hashProjectApiKey,
} from '@/lib/project-api-keys'

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const rate = await checkRateLimit(request, 'project-rotate-key', 10, 1, `${result.user.id}:${result.project.id}`)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many key rotation requests. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    }

    const nextApiKey = generateProjectApiKey()
    const nextHash = await hashProjectApiKey(nextApiKey)
    const nextLastFour = getProjectApiKeyLastFour(nextApiKey)

    const { error } = await result.admin.rpc('rotate_project_api_key', {
      p_project_id: result.project.id,
      p_key_hash: nextHash,
      p_key_last_four: nextLastFour,
      p_actor_user_id: result.user.id,
    })

    if (error) {
      return NextResponse.json({ error: 'Failed to rotate API key' }, { status: 500 })
    }

    await result.admin
      .from('project_api_keys')
      .update({ scopes: [...PROJECT_API_SCOPES], preset: 'full' })
      .eq('project_id', result.project.id)
      .eq('key_hash', nextHash)

    invalidateWidgetBootstrapCache({ projectId: result.project.id })
    return NextResponse.json({
      project_id: result.project.id,
      api_key: nextApiKey,
      api_key_last_four: nextLastFour,
    })
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
