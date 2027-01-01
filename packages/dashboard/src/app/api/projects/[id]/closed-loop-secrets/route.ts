import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import {
  deleteClosedLoopWebhookSecret,
  getClosedLoopSecretStatuses,
  saveClosedLoopWebhookSecret,
  type ClosedLoopProvider,
} from '@/lib/integration-secrets'
import { publicEnv } from '@/lib/public-env'

type RouteParams = { params: Promise<{ id: string }> }

function isValidProvider(value: unknown): value is ClosedLoopProvider {
  return value === 'github' || value === 'linear' || value === 'jira'
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const statuses = await getClosedLoopSecretStatuses(result.admin, id)
    const origin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
    return NextResponse.json({
      github: {
        ...statuses.github,
        webhookUrl: `${origin}/api/webhooks/github/${id}`,
      },
      linear: {
        ...statuses.linear,
        webhookUrl: `${origin}/api/webhooks/linear/${id}`,
      },
      jira: {
        ...statuses.jira,
        webhookUrl: `${origin}/api/webhooks/jira/${id}`,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to load closed-loop webhook status' }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const bodyResult = await readJsonBody<{
      provider?: string
      secret?: string
      generate?: boolean
    }>(request)
    if (!bodyResult.ok) return bodyResult.response

    const { provider, secret, generate } = bodyResult.data
    if (!isValidProvider(provider)) {
      return NextResponse.json({ error: 'Provider must be github, linear, or jira' }, { status: 400 })
    }

    const rawSecret = generate
      ? `fb_whsec_${randomBytes(24).toString('hex')}`
      : (secret || '').trim()

    if (rawSecret.length < 16) {
      return NextResponse.json({ error: 'Signing secret must be at least 16 characters' }, { status: 400 })
    }

    const saved = await saveClosedLoopWebhookSecret(result.admin, id, provider, rawSecret)
    const origin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
    return NextResponse.json({
      provider,
      configured: true,
      lastFour: saved.lastFour,
      generatedSecret: generate ? rawSecret : undefined,
      webhookUrl: `${origin}/api/webhooks/${provider}/${id}`,
    })
  } catch (error) {
    console.error('[closed-loop-secrets] Save failed:', error instanceof Error ? error.message : error)
    return NextResponse.json(
      { error: 'Failed to save webhook secret' },
      { status: 500 },
    )
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const bodyResult = await readJsonBody<{ provider?: string }>(request)
    if (!bodyResult.ok) return bodyResult.response
    const { provider } = bodyResult.data
    if (!isValidProvider(provider)) {
      return NextResponse.json({ error: 'Provider must be github, linear, or jira' }, { status: 400 })
    }

    await deleteClosedLoopWebhookSecret(result.admin, id, provider)
    return NextResponse.json({ provider, configured: false })
  } catch {
    return NextResponse.json({ error: 'Failed to remove webhook secret' }, { status: 500 })
  }
}
