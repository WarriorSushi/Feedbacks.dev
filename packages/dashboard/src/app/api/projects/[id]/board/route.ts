import { NextRequest, NextResponse } from 'next/server'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { hashBoardPassword } from '@/lib/jwt-sso'
import { sanitizeCustomBoardCss } from '@/lib/board-custom-css'
import { readJsonBody } from '@/lib/api-request'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import {
  BOARD_SETTINGS_FULL_COLUMNS,
  boardBrandingToColumns,
  normalizeBoardAnnouncementId,
  parseBoardBranding,
  sanitizeBoardAnnouncements,
  sanitizeBoardBranding,
  serializeBoardBranding,
} from '@/lib/public-board'

type RouteParams = { params: Promise<{ id: string }> }

const ALLOWED_TYPES = new Set(['idea', 'bug', 'praise', 'question'])
const TYPED_BOARD_COLUMN_ERROR = /could not find the '.*' column of 'public_board_settings' in the schema cache/i

async function getAuthedProject(projectId: string) {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const admin = await createAdminSupabase()
  const { data: project, error } = await admin
    .from('projects')
    .select('id, name, owner_user_id, plan_frozen_at')
    .eq('id', projectId)
    .eq('owner_user_id', user.id)
    .single()

  if (error || !project) {
    return { error: NextResponse.json({ error: 'Project not found' }, { status: 404 }) }
  }

  return { admin, project, user }
}

function sanitizeText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLength) : null
}

function sanitizeSlug(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  return slug ? slug.slice(0, 80) : null
}

function sanitizeShowTypes(value: unknown): string[] {
  if (!Array.isArray(value)) return ['idea', 'bug']
  const next = value
    .filter((entry): entry is string => typeof entry === 'string' && ALLOWED_TYPES.has(entry))
    .slice(0, 4)

  return next.length > 0 ? [...new Set(next)] : ['idea', 'bug']
}

function normalizeAnnouncementPublishedAt(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString()
  }
  return parsed.toISOString()
}

async function loadBoardSettings(projectId: string) {
  const admin = await createAdminSupabase()
  const { data: board } = await admin
    .from('public_board_settings')
    .select(BOARD_SETTINGS_FULL_COLUMNS)
    .eq('project_id', projectId)
    .maybeSingle()

  if (!board) {
    return {
      board: null,
      announcements: [],
      reports: [],
      stats: {
        followerCount: 0,
        watchCount: 0,
        openReportCount: 0,
      },
    }
  }

  const [announcementsResult, reportsResult, followCountResult, watchCountResult, accessExtResult] = await Promise.all([
    admin
      .from('board_announcements')
      .select('id, title, body, href, published_at, sort_order')
      .eq('board_id', board.id)
      .order('sort_order', { ascending: true })
      .order('published_at', { ascending: false }),
    admin
      .from('board_reports')
      .select('id, board_id, project_id, feedback_id, user_id, reporter_email, target_type, reason, details, status, created_at, updated_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(20),
    admin
      .from('board_follows')
      .select('id', { count: 'exact', head: true })
      .eq('board_id', board.id),
    admin
      .from('feedback_watches')
      .select('id', { count: 'exact', head: true })
      .eq('board_id', board.id),
    admin
      .from('public_board_settings')
      .select('access_mode, allowed_email_domains')
      .eq('id', board.id)
      .maybeSingle(),
  ])

  const announcements = (announcementsResult.data || []).map((announcement) => ({
    id: announcement.id,
    title: announcement.title,
    body: announcement.body,
    publishedAt: announcement.published_at,
    ...(announcement.href ? { href: announcement.href } : {}),
  }))

  const reports = reportsResult.data || []
  const openReportCount = reports.filter((report) => report.status === 'open').length

  const accessExtras = !accessExtResult.error && accessExtResult.data
    ? (accessExtResult.data as { access_mode?: string | null; allowed_email_domains?: string[] | null })
    : null

  return {
    board: {
      ...board,
      ...(accessExtras?.access_mode ? { access_mode: accessExtras.access_mode } : {}),
      ...(Array.isArray(accessExtras?.allowed_email_domains)
        ? { allowed_email_domains: accessExtras.allowed_email_domains }
        : {}),
      profile: parseBoardBranding(board),
      announcements,
    },
    announcements,
    reports,
    stats: {
      followerCount: followCountResult.count || 0,
      watchCount: watchCountResult.count || 0,
      openReportCount,
    },
  }
}

function buildBoardSettingsPayload(
  projectId: string,
  body: Record<string, unknown>,
  slug: string,
  showTypes: string[],
  customCss: string | null,
  profile: ReturnType<typeof sanitizeBoardBranding>,
  announcements: ReturnType<typeof sanitizeBoardAnnouncements>,
) {
  return {
    project_id: projectId,
    enabled: body.enabled === true,
    slug,
    title: sanitizeText(body.title, 120),
    description: sanitizeText(body.description, 280),
    display_name: sanitizeText(body.display_name, 60),
    show_types: showTypes,
    allow_submissions: body.allow_submissions !== false,
    require_email_to_vote: body.require_email_to_vote === true,
    custom_css: customCss,
    branding: serializeBoardBranding({ ...profile, announcements }),
    updated_at: new Date().toISOString(),
  }
}

const PUBLIC_LOGO_MARKER = '/storage/v1/object/public/product_update_images/'

function extractBoardLogoStoragePath(url: string | undefined, projectId: string): string | null {
  if (!url) return null
  const idx = url.indexOf(PUBLIC_LOGO_MARKER)
  if (idx === -1) return null
  try {
    const rawPath = url.slice(idx + PUBLIC_LOGO_MARKER.length).split(/[?#]/)[0]
    const decoded = decodeURIComponent(rawPath)
    if (!decoded.startsWith(`${projectId}/board-logo/`) || decoded.includes('..')) return null
    return decoded
  } catch {
    return null
  }
}

function isTypedBoardColumnError(message: string | undefined) {
  return Boolean(message && TYPED_BOARD_COLUMN_ERROR.test(message))
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedProject(id)
    if ('error' in result && !('project' in result)) return result.error
    const requestedSlug = request.nextUrl.searchParams.get('checkSlug')
    if (requestedSlug !== null) {
      const slug = sanitizeSlug(requestedSlug)
      if (!slug) {
        return NextResponse.json({ available: false, normalized: '', reason: 'invalid' })
      }
      const { admin } = result as Exclude<typeof result, { error: NextResponse }>
      const { data: collision, error } = await admin
        .from('public_board_settings')
        .select('project_id')
        .eq('slug', slug)
        .neq('project_id', id)
        .maybeSingle()
      if (error) {
        return NextResponse.json({ error: 'Slug availability could not be checked.' }, { status: 500 })
      }
      return NextResponse.json({ available: !collision, normalized: slug })
    }

    const payload = await loadBoardSettings(id)
    return NextResponse.json(payload)
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedProject(id)
    if ('error' in result && !('project' in result)) return result.error
    const { admin, project, user } = result as Exclude<typeof result, { error: NextResponse }>
    if (project.plan_frozen_at) {
      return NextResponse.json(
        { code: 'project_frozen', error: 'This project is frozen while your workspace exceeds the Free project limit.' },
        { status: 403 },
      )
    }

    const bodyResult = await readJsonBody(request)
    if (!bodyResult.ok) return bodyResult.response
    const body = bodyResult.data
    const displayName = sanitizeText(body.display_name, 60)
    if (!displayName) {
      return NextResponse.json({
        error: 'Review the highlighted board name.',
        fieldErrors: { display_name: ['Enter a display name for the public board.'] },
      }, { status: 400 })
    }
    const slug = sanitizeSlug(body.slug)
    if (!slug) {
      return NextResponse.json({
        error: 'Review the highlighted public link.',
        fieldErrors: { slug: ['Enter at least one letter or number for the public link.'] },
      }, { status: 400 })
    }
    const brandingInput = body.branding && typeof body.branding === 'object' && !Array.isArray(body.branding)
      ? body.branding as Record<string, unknown>
      : {}
    const websiteUrl = typeof brandingInput.websiteUrl === 'string' ? brandingInput.websiteUrl.trim() : ''
    if (websiteUrl) {
      let validWebsiteUrl = false
      try {
        const parsed = new URL(websiteUrl)
        validWebsiteUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:'
      } catch {
        validWebsiteUrl = false
      }
      if (!validWebsiteUrl) {
        return NextResponse.json({
          error: 'Review the highlighted website URL.',
          fieldErrors: { websiteUrl: ['Enter a complete http:// or https:// website URL.'] },
        }, { status: 400 })
      }
    }
    const accentColor = typeof brandingInput.accentColor === 'string' ? brandingInput.accentColor.trim() : ''
    if (accentColor && !/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(accentColor)) {
      return NextResponse.json({
        error: 'Review the highlighted accent color.',
        fieldErrors: { accentColor: ['Enter a hex color such as #0f766e.'] },
      }, { status: 400 })
    }

    let customCss: string | null
    try {
      customCss = sanitizeCustomBoardCss(body.custom_css)
    } catch (error) {
      return NextResponse.json(
        {
          code: 'invalid_custom_css',
          error: error instanceof Error ? error.message : 'Custom CSS is invalid.',
          fieldErrors: { custom_css: ['Review the CSS syntax and remove unsupported rules.'] },
        },
        { status: 400 },
      )
    }
    const { entitlements } = await getUserEntitlementsOnly(user.id)
    if (customCss && !entitlements.customBranding) {
      return NextResponse.json(
        {
          code: 'feature_not_in_plan',
          error: 'Custom board CSS requires Pro. Cover banners, brand logos, and accent colors work on all plans.',
          fieldErrors: { custom_css: ['Upgrade to Pro to apply custom CSS rules.'] },
        },
        { status: 403 },
      )
    }
    const showTypes = sanitizeShowTypes(body.show_types)
    const sanitizedBrandingInput = entitlements.customBranding
      ? brandingInput
      : { ...brandingInput, hidePoweredBy: false }
    const profile = sanitizeBoardBranding(
      sanitizedBrandingInput as Parameters<typeof sanitizeBoardBranding>[0],
    )
    const announcements = sanitizeBoardAnnouncements(body.announcements)
    const existing = await admin
      .from('public_board_settings')
      .select('id, branding')
      .eq('project_id', id)
      .maybeSingle()
    const previousLogoUrl = existing.data
      ? parseBoardBranding(existing.data as Record<string, unknown>).logoUrl
      : undefined

    const payload = buildBoardSettingsPayload(
      id,
      body as Record<string, unknown>,
      slug,
      showTypes,
      customCss,
      profile,
      announcements,
    )
    const rawAccessMode = typeof body.access_mode === 'string' ? body.access_mode : undefined
    const validAccessModes = new Set(['public', 'unlisted', 'password', 'domain_allowlist', 'jwt_only'])
    const accessMode = rawAccessMode && validAccessModes.has(rawAccessMode) ? rawAccessMode : undefined
    const restrictedModes = new Set(['password', 'domain_allowlist', 'jwt_only'])
    if (accessMode && restrictedModes.has(accessMode)) {
      const { entitlements } = await getUserEntitlementsOnly(user.id)
      if (!entitlements.privateBoards) {
        return NextResponse.json(
          {
            code: 'feature_not_in_plan',
            error: 'Private boards (password, email domain allowlist, and JWT SSO only) require Pro.',
          },
          { status: 403 },
        )
      }
    }
    const rawAllowedDomains = Array.isArray(body.allowed_email_domains)
      ? body.allowed_email_domains
          .filter((d): d is string => typeof d === 'string')
          .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
          .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))
          .slice(0, 20)
      : undefined
    const rawAccessPassword = typeof body.access_password === 'string' && body.access_password.trim().length > 0
      ? body.access_password.trim()
      : null

    const typedColumns = boardBrandingToColumns(profile)
    const shouldHideFromDirectory =
      accessMode === 'unlisted' || Boolean(accessMode && restrictedModes.has(accessMode))

    const typedPayload = {
      ...payload,
      ...typedColumns,
      ...(shouldHideFromDirectory ? { directory_opt_in: false } : {}),
      ...(accessMode ? { access_mode: accessMode } : {}),
      ...(rawAllowedDomains ? { allowed_email_domains: rawAllowedDomains } : {}),
      ...(rawAccessPassword ? { access_password_hash: hashBoardPassword(rawAccessPassword) } : {}),
    }

    let boardId = existing.data?.id as string | undefined

    if (boardId) {
      const { error } = await admin
        .from('public_board_settings')
        .update(typedPayload)
        .eq('id', boardId)

      if (error) {
        if (error.code === '23505') {
          return NextResponse.json({ error: 'That board slug is already taken.' }, { status: 409 })
        }
        if (!isTypedBoardColumnError(error.message)) {
          console.error('[board] Failed to update board settings:', error.message)
          return NextResponse.json({ error: 'Failed to update board settings' }, { status: 500 })
        }

        const { error: legacyError } = await admin
          .from('public_board_settings')
          .update(payload)
          .eq('id', boardId)

        if (legacyError) {
          if (legacyError.code === '23505') {
            return NextResponse.json({ error: 'That board slug is already taken.' }, { status: 409 })
          }
          console.error('[board] Failed to update legacy board settings:', legacyError.message)
          return NextResponse.json({ error: 'Failed to update board settings' }, { status: 500 })
        }
      }
    } else {
      const { data, error } = await admin
        .from('public_board_settings')
        .insert(typedPayload)
        .select('id')
        .single()

      if (error || !data) {
        if (error?.code === '23505') {
          return NextResponse.json({ error: 'That board slug is already taken.' }, { status: 409 })
        }
        if (!isTypedBoardColumnError(error?.message)) {
          console.error('[board] Failed to create board settings:', error?.message)
          return NextResponse.json({ error: 'Failed to create board settings' }, { status: 500 })
        }

        const legacyInsert = await admin
          .from('public_board_settings')
          .insert(payload)
          .select('id')
          .single()

        if (legacyInsert.error || !legacyInsert.data) {
          if (legacyInsert.error?.code === '23505') {
            return NextResponse.json({ error: 'That board slug is already taken.' }, { status: 409 })
          }
          console.error('[board] Failed to create legacy board settings:', legacyInsert.error?.message)
          return NextResponse.json({ error: 'Failed to create board settings' }, { status: 500 })
        }

        boardId = legacyInsert.data.id
      } else {
        boardId = data.id
      }
    }

    if (announcements.length > 0) {
      const { data: existingAnnouncements } = await admin
        .from('board_announcements')
        .select('id')
        .eq('board_id', boardId)
      const ownedAnnouncementIds = new Set((existingAnnouncements || []).map((row) => row.id))
      const announcementRows = announcements.map((announcement, index) => {
        const candidateId = normalizeBoardAnnouncementId(announcement.id)
        return {
          id: candidateId && ownedAnnouncementIds.has(candidateId) ? candidateId : crypto.randomUUID(),
          board_id: boardId,
          project_id: id,
          title: announcement.title,
          body: announcement.body,
          href: announcement.href || null,
          sort_order: index,
          published_at: normalizeAnnouncementPublishedAt(announcement.publishedAt),
          created_by: user.id,
        }
      })
      const { error } = await admin.from('board_announcements').upsert(announcementRows, { onConflict: 'id' })

      if (error) {
        console.error('[board] Failed to save board announcements:', error.message)
        return NextResponse.json({ error: 'Failed to save board announcements' }, { status: 500 })
      }

      const retainedIds = new Set(announcementRows.map((row) => row.id))
      const staleIds = Array.from(ownedAnnouncementIds).filter((existingId) => !retainedIds.has(existingId))
      if (staleIds.length > 0) {
        await admin.from('board_announcements').delete().eq('board_id', boardId).in('id', staleIds)
      }
    } else {
      await admin.from('board_announcements').delete().eq('board_id', boardId)
    }

    if (previousLogoUrl && previousLogoUrl !== profile.logoUrl) {
      const oldLogoPath = extractBoardLogoStoragePath(previousLogoUrl, id)
      if (oldLogoPath) {
        try {
          await admin.storage.from('product_update_images').remove([oldLogoPath])
        } catch (cleanupError) {
          console.error('[board] Failed to remove replaced board logo:', cleanupError)
        }
      }
    }

    return NextResponse.json(await loadBoardSettings(id))
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
