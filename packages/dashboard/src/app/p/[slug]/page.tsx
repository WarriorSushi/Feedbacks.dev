import { cache } from 'react'
import { cookies } from 'next/headers'
import { createAdminSupabase, getRequestUser } from '@/lib/supabase-server'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { loadBoardDirectoryEntries, recommendBoards } from '@/lib/board-discovery'
import {
  BOARD_SETTINGS_FULL_COLUMNS,
  isBoardListedInDirectory,
  isBoardPubliclyAccessible,
  parseBoardBranding,
} from '@/lib/public-board'
import { PublicBoard } from './public-board'
import { BoardAccessGate } from '@/components/boards/BoardAccessGate'
import {
  boardSsoCookieName,
  boardUnlockCookieName,
  verifyBoardCookiePayload,
} from '@/lib/jwt-sso'
import { sanitizeCustomBoardCss } from '@/lib/board-custom-css'
import { SITE_ORIGIN } from '@/lib/site'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { getPublicBoardCaptchaConfiguration } from '@/lib/captcha'

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ page?: string; tab?: string }>
}

const PUBLIC_FEEDBACK_PAGE_SIZE = 30

const getPublicBoardBySlug = cache(async (slug: string) => {
  const admin = await createAdminSupabase()
  const { data } = await admin
    .from('public_board_settings')
    .select(BOARD_SETTINGS_FULL_COLUMNS)
    .eq('slug', slug)
    .eq('enabled', true)
    .single()
  return data
})

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const board = await getPublicBoardBySlug(slug)

  if (!board || !isBoardPubliclyAccessible(board)) {
    return {
      title: 'Board not found',
      description: 'This board is not publicly available.',
      robots: { index: false, follow: false },
    }
  }

  const branding = parseBoardBranding(board)

  const title = branding.heroTitle || board?.title || 'Feature Board'
  const description = branding.heroDescription || board?.description || 'Vote on requests, add context, and follow the public layer of the team feedback workflow.'
  return {
    title,
    description,
    alternates: { canonical: `/p/${slug}` },
    robots: isBoardListedInDirectory(board)
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: 'website',
      url: `${SITE_ORIGIN}/p/${slug}`,
      title,
      description,
      siteName: 'feedbacks.dev',
      images: [{ url: `/p/${slug}/opengraph-image`, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`/p/${slug}/opengraph-image`],
    },
  }
}

export default async function PublicBoardPage({ params, searchParams }: PageProps) {
  const [{ slug }, query, admin] = await Promise.all([
    params,
    searchParams,
    createAdminSupabase(),
  ])
  const requestedPage = Math.max(1, Math.min(1000, Number(query?.page) || 1))

  // Stage 1: Fetch board, authenticated user, and directory entries concurrently
  const [board, user, directoryEntries] = await Promise.all([
    getPublicBoardBySlug(slug),
    getRequestUser(),
    loadBoardDirectoryEntries(),
  ])

  if (!board || !isBoardPubliclyAccessible(board)) notFound()
  const branding = parseBoardBranding(board)

  // Stage 2: Fetch public feedback, announcements, published changelog updates, project owner, and user follow state concurrently
  const nowIso = new Date().toISOString()
  const [
    { data: feedback, count: feedbackCount },
    { data: announcementsData },
    { data: updatesData },
    projectInfoRes,
    followRes,
  ] = await Promise.all([
    admin
      .from('feedback')
      .select('id, message, type, status, vote_count, created_at', { count: 'exact' })
      .eq('project_id', board.project_id)
      .eq('is_public', true)
      .eq('is_archived', false)
      .in('type', board.show_types || ['idea', 'bug'])
      .order('vote_count', { ascending: false })
      .order('created_at', { ascending: false })
      .range(
        (requestedPage - 1) * PUBLIC_FEEDBACK_PAGE_SIZE,
        requestedPage * PUBLIC_FEEDBACK_PAGE_SIZE - 1,
      ),
    admin
      .from('board_announcements')
      .select('id, title, body, href, published_at, sort_order')
      .eq('board_id', board.id)
      .order('sort_order', { ascending: true })
      .order('published_at', { ascending: false }),
    admin
      .from('product_updates')
      .select('id, title, summary, highlights, version_label, published_at, cta_label, cta_url, image_path, image_alt_text')
      .eq('project_id', board.project_id)
      .eq('status', 'published')
      .eq('is_enabled', true)
      .lte('published_at', nowIso)
      .order('published_at', { ascending: false })
      .limit(25),
    admin
      .from('projects')
      .select('id, owner_user_id')
      .eq('id', board.project_id)
      .maybeSingle(),
    user
      ? admin
          .from('board_follows')
          .select('id')
          .eq('board_id', board.id)
          .eq('user_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const ownerUserId = projectInfoRes.data?.owner_user_id || null
  const ownerBilling = ownerUserId ? await getUserEntitlementsOnly(ownerUserId) : null
  const canCustomBrand = Boolean(ownerBilling?.entitlements.customBranding)

  // Stage 3: Fetch public comments and user watched request IDs concurrently
  const feedbackIds = (feedback || []).map((f) => f.id)
  const [notesRes, watchesRes] = feedbackIds.length > 0
    ? await Promise.all([
        admin
          .from('feedback_notes')
          .select('id, feedback_id, content, created_at')
          .eq('is_public', true)
          .in('feedback_id', feedbackIds)
          .order('created_at', { ascending: true }),
        user
          ? admin
              .from('feedback_watches')
              .select('feedback_id')
              .eq('board_id', board.id)
              .eq('user_id', user.id)
              .in('feedback_id', feedbackIds)
          : Promise.resolve({ data: [] as { feedback_id: string }[] }),
      ])
    : [{ data: [] }, { data: [] as { feedback_id: string }[] }]

  const comments = (notesRes.data || []) as { id: string; feedback_id: string; content: string; created_at: string }[]
  const canModerate = Boolean(user && ownerUserId && user.id === ownerUserId)

  // Private / Internal board access gate (gracefully skips if migration 070 access_mode isn't applied)
  if (!canModerate) {
    const { data: gateRow } = await admin
      .from('public_board_settings')
      .select('access_mode')
      .eq('id', board.id)
      .maybeSingle()
    const accessMode = (gateRow as { access_mode?: string } | null)?.access_mode || 'public'
    if (accessMode === 'password' || accessMode === 'domain_allowlist' || accessMode === 'jwt_only') {
      const cookieStore = await cookies()
      const ssoValid = verifyBoardCookiePayload(cookieStore.get(boardSsoCookieName(board.slug))?.value)
      const unlockValid = accessMode !== 'jwt_only'
        ? verifyBoardCookiePayload(cookieStore.get(boardUnlockCookieName(board.slug))?.value)
        : null
      if (!ssoValid && !unlockValid) {
        return (
          <BoardAccessGate
            slug={board.slug}
            boardTitle={board.display_name || board.title || board.slug}
            mode={accessMode}
          />
        )
      }
    }
  }
  const initialFollowed = Boolean(followRes.data)
  const initialWatchedIds = ((watchesRes.data || []) as { feedback_id: string }[]).map((watch) => watch.feedback_id)
  const recommendations = recommendBoards(directoryEntries, board.slug, branding.categories || [], 3)
  const publicUpdates = (updatesData || []).map((u) => {
    const publicImageUrl = u.image_path
      ? admin.storage.from('product_update_images').getPublicUrl(u.image_path).data.publicUrl
      : null
    return {
      id: u.id,
      title: u.title,
      summary: u.summary,
      highlights: Array.isArray(u.highlights) ? u.highlights : [],
      versionLabel: u.version_label,
      publishedAt: u.published_at || new Date().toISOString(),
      ctaLabel: u.cta_label,
      ctaUrl: u.cta_url,
      imageUrl: publicImageUrl,
      imageAlt: u.image_alt_text,
    }
  })

  const boardJsonLd = isBoardListedInDirectory(board)
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: branding.heroTitle || board.title || board.slug,
            description: branding.heroDescription || board.description || 'Public feature board and voting roadmap.',
            url: `${SITE_ORIGIN}/p/${board.slug}`,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
              { '@type': 'ListItem', position: 2, name: 'Public Boards', item: `${SITE_ORIGIN}/boards` },
              { '@type': 'ListItem', position: 3, name: board.display_name || board.title || board.slug, item: `${SITE_ORIGIN}/p/${board.slug}` },
            ],
          },
        ],
      }
    : null

  const captchaRaw = getPublicBoardCaptchaConfiguration()
  const captchaConfig = captchaRaw
    ? { provider: captchaRaw.provider, siteKey: captchaRaw.siteKey }
    : null

  return (
    <>
      {boardJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(boardJsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      <PublicBoard
        board={{
          projectId: board.project_id,
          title: board.title,
          description: board.description,
          slug: board.slug,
          allow_submissions: board.allow_submissions,
          show_types: board.show_types || ['idea', 'bug'],
          branding,
          customCss: (() => {
            if (!canCustomBrand) return null
            try {
              return sanitizeCustomBoardCss(board.custom_css)
            } catch {
              return null
            }
          })(),
          displayName: board.display_name || null,
          hidePoweredBy: Boolean(canCustomBrand && branding.hidePoweredBy),
        }}
        initialFeedback={feedback || []}
        initialUpdates={publicUpdates}
        totalFeedback={feedbackCount || 0}
        pagination={{
          currentPage: requestedPage,
          pageCount: Math.max(1, Math.ceil((feedbackCount || 0) / PUBLIC_FEEDBACK_PAGE_SIZE)),
        }}
        initialComments={comments}
        initialAnnouncements={(announcementsData || []).map((announcement) => ({
          id: announcement.id,
          title: announcement.title,
          body: announcement.body,
          publishedAt: announcement.published_at,
          ...(announcement.href ? { href: announcement.href } : {}),
        }))}
        canModerate={canModerate}
        viewerSignedIn={Boolean(user)}
        initialFollowed={initialFollowed}
        initialWatchedIds={initialWatchedIds}
        recommendations={recommendations}
        captchaConfig={captchaConfig}
        initialTab={query?.tab === 'changelog' ? 'changelog' : 'requests'}
      />
    </>
  )
}
