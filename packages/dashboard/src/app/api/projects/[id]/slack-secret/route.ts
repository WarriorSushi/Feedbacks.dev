import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import {
  deleteProjectExtraSecret,
  getProjectExtraSecretStatus,
  saveProjectExtraSecret,
} from '@/lib/integration-secrets'
import { publicEnv } from '@/lib/public-env'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const status = await getProjectExtraSecretStatus(result.admin, id, 'slack_signing')
  return NextResponse.json({
    ...status,
    webhookUrl: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/api/webhooks/slack/${id}`,
  })
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  const bodyResult = await readJsonBody<{ signingSecret?: string }>(request)
  if (!bodyResult.ok) return bodyResult.response

  const secret = (bodyResult.data.signingSecret || '').trim()
  if (secret.length < 16) {
    return NextResponse.json({ error: 'Slack Signing Secret must be at least 16 characters.' }, { status: 400 })
  }
  const saved = await saveProjectExtraSecret(result.admin, id, 'slack_signing', secret)
  return NextResponse.json({
    configured: true,
    lastFour: saved.lastFour,
    webhookUrl: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/api/webhooks/slack/${id}`,
  })
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const result = await getAuthedUserAndProject(id)
  if ('error' in result) return result.error

  await deleteProjectExtraSecret(result.admin, id, 'slack_signing')
  return NextResponse.json({ configured: false })
}
