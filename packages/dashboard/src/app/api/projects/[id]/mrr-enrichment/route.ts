import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import { readJsonBody } from '@/lib/api-request'
import {
  deleteProjectExtraSecret,
  getProjectExtraSecretStatus,
  saveProjectExtraSecret,
} from '@/lib/integration-secrets'
import type { MrrProvider } from '@/lib/mrr-enrichment'

type RouteParams = { params: Promise<{ id: string }> }

function secretKindFor(provider: MrrProvider) {
  return provider === 'stripe' ? 'stripe_mrr' : 'dodo_mrr'
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const [stripe, dodo] = await Promise.all([
    getProjectExtraSecretStatus(result.admin, id, 'stripe_mrr'),
    getProjectExtraSecretStatus(result.admin, id, 'dodo_mrr'),
  ])

  return NextResponse.json({ stripe, dodo })
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const feature = await assertFeatureAccess(result.user.id, 'mrrEnrichment')
  if (!feature.allowed) {
    return NextResponse.json({ code: feature.code, error: feature.message }, { status: 403 })
  }

  const bodyResult = await readJsonBody<{ provider?: string; apiKey?: string }>(request)
  if (!bodyResult.ok) return bodyResult.response

  const provider = bodyResult.data.provider
  if (provider !== 'stripe' && provider !== 'dodo') {
    return NextResponse.json({ error: 'Provider must be stripe or dodo.' }, { status: 400 })
  }
  const apiKey = (bodyResult.data.apiKey || '').trim()
  if (apiKey.length < 16) {
    return NextResponse.json({ error: 'Enter a valid read-only API key (16+ characters).' }, { status: 400 })
  }

  const saved = await saveProjectExtraSecret(result.admin, id, secretKindFor(provider), apiKey)
  return NextResponse.json({ provider, configured: true, lastFour: saved.lastFour })
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const bodyResult = await readJsonBody<{ provider?: string }>(request)
  if (!bodyResult.ok) return bodyResult.response
  const provider = bodyResult.data.provider
  if (provider !== 'stripe' && provider !== 'dodo') {
    return NextResponse.json({ error: 'Provider must be stripe or dodo.' }, { status: 400 })
  }

  await deleteProjectExtraSecret(result.admin, id, secretKindFor(provider))
  return NextResponse.json({ provider, configured: false })
}
