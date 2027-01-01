import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { assertFeatureAccess } from '@/lib/billing'
import { readJsonBody } from '@/lib/api-request'
import {
  buildDomainDnsInstructions,
  generateDomainVerificationToken,
  invalidateCustomDomainCache,
  normalizeCustomDomain,
  verifyCustomDomainDns,
} from '@/lib/custom-domains'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { data: board, error } = await result.admin
      .from('public_board_settings')
      .select('custom_domain, custom_domain_verified_at, custom_domain_verification_token')
      .eq('project_id', id)
      .maybeSingle()

    if (error) {
      return NextResponse.json({
        configured: false,
        customDomain: null,
        verified: false,
        verifiedAt: null,
        dns: null,
        migrationPending: true,
      })
    }

    const domain = board?.custom_domain || null
    const token = board?.custom_domain_verification_token || null
    return NextResponse.json({
      configured: Boolean(domain),
      customDomain: domain,
      verified: Boolean(board?.custom_domain_verified_at),
      verifiedAt: board?.custom_domain_verified_at || null,
      dns: domain && token ? buildDomainDnsInstructions(domain, token) : null,
      migrationPending: false,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to load custom domain settings' }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const feature = await assertFeatureAccess(result.user.id, 'customDomain')
    if (!feature.allowed) {
      return NextResponse.json({ code: feature.code, error: feature.message }, { status: 403 })
    }

    const bodyResult = await readJsonBody<{ domain?: string }>(request)
    if (!bodyResult.ok) return bodyResult.response

    const normalized = normalizeCustomDomain(bodyResult.data.domain || '')
    if (!normalized) {
      return NextResponse.json(
        { error: 'Enter a valid subdomain like feedback.yourdomain.com (no protocol, path, IP, or feedbacks.dev domain).' },
        { status: 400 },
      )
    }

    const { data: conflict } = await result.admin
      .from('public_board_settings')
      .select('project_id')
      .eq('custom_domain', normalized)
      .neq('project_id', id)
      .maybeSingle()

    if (conflict) {
      return NextResponse.json({ error: 'This custom domain is already connected to another board.' }, { status: 409 })
    }

    const token = generateDomainVerificationToken()
    const { data: existingBoard } = await result.admin
      .from('public_board_settings')
      .select('custom_domain')
      .eq('project_id', id)
      .maybeSingle()

    if (!existingBoard) {
      return NextResponse.json(
        { error: 'Save your public board settings once before attaching a custom domain.' },
        { status: 400 },
      )
    }

    const { error } = await result.admin
      .from('public_board_settings')
      .update({
        custom_domain: normalized,
        custom_domain_verification_token: token,
        custom_domain_verified_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('project_id', id)

    if (error) {
      return NextResponse.json({ error: 'Custom domain could not be saved. Ensure migration 070 is applied.' }, { status: 500 })
    }

    invalidateCustomDomainCache(existingBoard.custom_domain)
    invalidateCustomDomainCache(normalized)

    return NextResponse.json({
      configured: true,
      customDomain: normalized,
      verified: false,
      verifiedAt: null,
      dns: buildDomainDnsInstructions(normalized, token),
    })
  } catch {
    return NextResponse.json({ error: 'Failed to save custom domain' }, { status: 500 })
  }
}

export async function PUT(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const feature = await assertFeatureAccess(result.user.id, 'customDomain')
    if (!feature.allowed) {
      return NextResponse.json({ code: feature.code, error: feature.message }, { status: 403 })
    }

    const { data: board } = await result.admin
      .from('public_board_settings')
      .select('custom_domain, custom_domain_verification_token')
      .eq('project_id', id)
      .maybeSingle()

    if (!board?.custom_domain || !board?.custom_domain_verification_token) {
      return NextResponse.json({ error: 'No custom domain configured yet.' }, { status: 400 })
    }

    const check = await verifyCustomDomainDns(board.custom_domain, board.custom_domain_verification_token)
    if (!check.verified) {
      return NextResponse.json({
        verified: false,
        customDomain: board.custom_domain,
        foundTxt: check.foundTxt,
        foundCname: check.foundCname,
        message: 'DNS record not detected yet. Add either the CNAME or TXT record and retry in a few minutes.',
      })
    }

    const verifiedAt = new Date().toISOString()
    await result.admin
      .from('public_board_settings')
      .update({
        custom_domain_verified_at: verifiedAt,
        updated_at: verifiedAt,
      })
      .eq('project_id', id)

    invalidateCustomDomainCache(board.custom_domain)

    return NextResponse.json({
      verified: true,
      matchedBy: check.matchedBy,
      customDomain: board.custom_domain,
      verifiedAt,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to verify custom domain DNS' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const { data: existing } = await result.admin
      .from('public_board_settings')
      .select('custom_domain')
      .eq('project_id', id)
      .maybeSingle()

    await result.admin
      .from('public_board_settings')
      .update({
        custom_domain: null,
        custom_domain_verification_token: null,
        custom_domain_verified_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('project_id', id)

    invalidateCustomDomainCache(existing?.custom_domain)
    return NextResponse.json({ configured: false, customDomain: null, verified: false })
  } catch {
    return NextResponse.json({ error: 'Failed to remove custom domain' }, { status: 500 })
  }
}
