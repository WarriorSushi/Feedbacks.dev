import { ImageResponse } from 'next/og'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getUserEntitlementsOnly } from '@/lib/billing'
import { isRestrictedBoardAccessMode, loadBoardAccessConfig } from '@/lib/board-access'
import {
  BOARD_ACCESS_COLUMNS,
  isBoardPubliclyAccessible,
  parseBoardBranding,
} from '@/lib/public-board'

export const alt = 'Public Product Board on feedbacks.dev'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

export default async function PublicBoardOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  let boardTitle = 'Public Product Board'
  let boardDescription = 'Vote on ideas, track bugs, and follow shipped releases.'
  let accentColor = '#346BCB'
  let requestCount = 0
  let voteCount = 0
  let hidePoweredBy = false
  let found = false

  try {
    const admin = await createAdminSupabase()
    const { data: board } = await admin
      .from('public_board_settings')
      .select(BOARD_ACCESS_COLUMNS)
      .eq('slug', slug)
      .eq('enabled', true)
      .maybeSingle()

    if (board && isBoardPubliclyAccessible(board)) {
      const accessCfg = await loadBoardAccessConfig(admin, board as unknown as Record<string, unknown>)
      if (isRestrictedBoardAccessMode(accessCfg.accessMode)) {
        boardTitle = (board.display_name || board.title || 'Private Product Board').slice(0, 64)
        boardDescription = 'Restricted private board. Sign in or unlock access to view requests.'
      } else {
      found = true
      const branding = parseBoardBranding(board)
      boardTitle = (board.display_name || branding.displayName || branding.heroTitle || board.title || slug).slice(0, 64)
      boardDescription = (
        branding.heroDescription ||
        branding.tagline ||
        'Vote on feature requests, report bugs, and follow shipped releases.'
      ).slice(0, 150)
      if (branding.accentColor && HEX_COLOR_RE.test(branding.accentColor)) {
        accentColor = branding.accentColor
      }

      const [feedbackRes, projectRes] = await Promise.all([
        admin
          .from('feedback')
          .select('vote_count', { count: 'exact' })
          .eq('project_id', board.project_id)
          .eq('is_public', true)
          .eq('is_archived', false),
        admin
          .from('projects')
          .select('owner_user_id')
          .eq('id', board.project_id)
          .maybeSingle(),
      ])

      requestCount = feedbackRes.count || 0
      voteCount = (feedbackRes.data || []).reduce((sum, row) => sum + (Number(row.vote_count) || 0), 0)

      if (projectRes.data?.owner_user_id && branding.hidePoweredBy) {
        const billing = await getUserEntitlementsOnly(projectRes.data.owner_user_id)
        hidePoweredBy = Boolean(billing?.entitlements.customBranding)
      }
      }
    }
  } catch {
    // Render clean Studio fallback card on transient read error
  }

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: 'center',
          background: '#F7F6F2',
          color: '#171923',
          display: 'flex',
          height: '100%',
          justifyContent: 'center',
          padding: '44px',
          width: '100%',
        }}
      >
        <div
          style={{
            background: '#FCFCFA',
            border: '2px solid #171923',
            boxShadow: '10px 10px 0px #171923',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          {/* Accent Rule */}
          <div style={{ background: accentColor, display: 'flex', height: 10, width: '100%' }} />

          {/* Header Bar */}
          <div
            style={{
              alignItems: 'center',
              background: '#F2F1EC',
              borderBottom: '1.5px solid #E2E1D9',
              display: 'flex',
              fontSize: 17,
              fontWeight: 700,
              justifyContent: 'space-between',
              padding: '14px 40px',
              width: '100%',
            }}
          >
            <span style={{ color: '#585D6E', letterSpacing: 1.2 }}>
              {found ? 'PUBLIC ROADMAP & VOTING BOARD' : 'FEEDBACKS.DEV BOARDS'}
            </span>
            <span
              style={{
                background: '#FCFCFA',
                border: '1.5px solid #D5D4CB',
                color: '#171923',
                fontSize: 16,
                padding: '4px 12px',
              }}
            >
              /p/{slug.slice(0, 32)}
            </span>
          </div>

          {/* Center Body */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              justifyContent: 'center',
              padding: '32px 48px',
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: 58,
                fontWeight: 700,
                letterSpacing: -2.4,
                lineHeight: 1.06,
              }}
            >
              {boardTitle}
            </div>
            <div
              style={{
                color: '#585D6E',
                display: 'flex',
                fontSize: 25,
                lineHeight: 1.38,
                marginTop: 18,
              }}
            >
              {boardDescription}
            </div>

            {found ? (
              <div style={{ display: 'flex', gap: 14, marginTop: 30 }}>
                <div
                  style={{
                    background: '#F2F1EC',
                    border: '1.5px solid #D5D4CB',
                    color: '#171923',
                    display: 'flex',
                    fontSize: 19,
                    fontWeight: 700,
                    padding: '10px 18px',
                  }}
                >
                  {requestCount} Requests
                </div>
                <div
                  style={{
                    background: '#E5ECFA',
                    border: `1.5px solid ${accentColor}`,
                    color: '#171923',
                    display: 'flex',
                    fontSize: 19,
                    fontWeight: 700,
                    padding: '10px 18px',
                  }}
                >
                  {voteCount} Votes
                </div>
                <div
                  style={{
                    background: '#E7F6EE',
                    border: '1.5px solid #047857',
                    color: '#046C3A',
                    display: 'flex',
                    fontSize: 19,
                    fontWeight: 700,
                    padding: '10px 18px',
                  }}
                >
                  Open for ideas
                </div>
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <div
            style={{
              alignItems: 'center',
              borderTop: '1.5px solid #E2E1D9',
              display: 'flex',
              fontSize: 19,
              justifyContent: 'space-between',
              padding: '18px 48px',
            }}
          >
            {hidePoweredBy ? (
              <span style={{ color: '#585D6E', fontWeight: 600 }}>Public feedback &amp; changelog</span>
            ) : (
              <div style={{ alignItems: 'center', display: 'flex', fontWeight: 700 }}>
                <span style={{ color: '#585D6E', marginRight: 8 }}>Powered by</span>
                <span style={{ color: '#D94D73' }}>feedbacks</span>
                <span style={{ color: '#171923' }}>.dev</span>
              </div>
            )}
            <span
              style={{
                background: accentColor,
                border: '1.5px solid #171923',
                color: '#FAF9F5',
                fontSize: 17,
                fontWeight: 700,
                padding: '7px 16px',
              }}
            >
              Vote &amp; Submit Idea
            </span>
          </div>
        </div>
      </div>
    ),
    size,
  )
}
