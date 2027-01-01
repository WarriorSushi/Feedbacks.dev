import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import {
  deleteProjectCaptchaSecret,
  getProjectCaptchaSecretStatus,
  saveProjectCaptchaSecret,
  type ProjectCaptchaProvider,
} from '@/lib/integration-secrets'

type RouteParams = { params: Promise<{ id: string }> }

function isValidProvider(value: unknown): value is ProjectCaptchaProvider {
  return value === 'turnstile' || value === 'hcaptcha'
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error

  const statuses = await getProjectCaptchaSecretStatus(auth.admin, auth.project.id)
  return NextResponse.json({
    ...statuses,
    managedHcaptchaAvailable: Boolean(
      process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY?.trim() && process.env.HCAPTCHA_SECRET_KEY?.trim(),
    ),
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error

  const bodyResult = await readJsonBody<{ provider?: unknown; secret?: unknown }>(request)
  if (!bodyResult.ok) return bodyResult.response
  const { provider, secret } = bodyResult.data

  if (!isValidProvider(provider)) {
    return NextResponse.json({ error: 'Provider must be "turnstile" or "hcaptcha".' }, { status: 400 })
  }
  if (typeof secret !== 'string' || secret.trim().length < 10) {
    return NextResponse.json({ error: 'Enter a valid secret key (at least 10 characters).' }, { status: 400 })
  }

  try {
    const saved = await saveProjectCaptchaSecret(auth.admin, auth.project.id, provider, secret)
    return NextResponse.json({ provider, configured: true, lastFour: saved.lastFour })
  } catch (err) {
    console.error('Failed to save project captcha secret', err)
    return NextResponse.json(
      { error: 'Failed to save captcha secret key.' },
      { status: 500 },
    )
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error

  const bodyResult = await readJsonBody<{ provider?: unknown }>(request)
  if (!bodyResult.ok) return bodyResult.response
  if (!isValidProvider(bodyResult.data.provider)) {
    return NextResponse.json({ error: 'Provider must be "turnstile" or "hcaptcha".' }, { status: 400 })
  }

  try {
    await deleteProjectCaptchaSecret(auth.admin, auth.project.id, bodyResult.data.provider)
    return NextResponse.json({ provider: bodyResult.data.provider, configured: false, lastFour: null })
  } catch (err) {
    console.error('Failed to delete project captcha secret', err)
    return NextResponse.json({ error: 'Failed to delete captcha secret key.' }, { status: 500 })
  }
}
