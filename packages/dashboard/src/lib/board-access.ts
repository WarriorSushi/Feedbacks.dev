import type { SupabaseClient } from '@supabase/supabase-js'
import {
  boardPasswordFingerprint,
  boardSsoCookieName,
  boardUnlockCookieName,
  isEmailDomainAllowed,
  verifyBoardCookiePayload,
} from '@/lib/jwt-sso'
import { isBoardPubliclyAccessible } from '@/lib/public-board'

export type RestrictedBoardAccessMode = 'password' | 'domain_allowlist' | 'jwt_only'
export type EffectiveBoardAccessMode = 'public' | 'unlisted' | RestrictedBoardAccessMode

export function isRestrictedBoardAccessMode(mode: unknown): mode is RestrictedBoardAccessMode {
  return mode === 'password' || mode === 'domain_allowlist' || mode === 'jwt_only'
}

export async function loadBoardAccessConfig(
  admin: SupabaseClient,
  board: Record<string, unknown>,
): Promise<{
  accessMode: EffectiveBoardAccessMode
  passwordHash: string | null
  allowedEmailDomains: string[]
}> {
  if ('access_mode' in board) {
    const rawMode = board.access_mode
    const accessMode: EffectiveBoardAccessMode =
      rawMode === 'unlisted' || isRestrictedBoardAccessMode(rawMode) ? rawMode : 'public'
    const passwordHash = typeof board.access_password_hash === 'string' ? board.access_password_hash : null
    const allowedEmailDomains = Array.isArray(board.allowed_email_domains)
      ? board.allowed_email_domains.filter((d): d is string => typeof d === 'string')
      : []
    return { accessMode, passwordHash, allowedEmailDomains }
  }

  const boardId = typeof board.id === 'string' ? board.id : null
  if (!boardId) {
    return { accessMode: 'public', passwordHash: null, allowedEmailDomains: [] }
  }

  const { data, error } = await admin
    .from('public_board_settings')
    .select('access_mode, access_password_hash, allowed_email_domains')
    .eq('id', boardId)
    .maybeSingle()

  if (error || !data) {
    return { accessMode: 'public', passwordHash: null, allowedEmailDomains: [] }
  }

  const row = data as {
    access_mode?: string | null
    access_password_hash?: string | null
    allowed_email_domains?: string[] | null
  }
  const rawMode = row.access_mode
  const accessMode: EffectiveBoardAccessMode =
    rawMode === 'unlisted' || isRestrictedBoardAccessMode(rawMode) ? rawMode : 'public'
  return {
    accessMode,
    passwordHash: row.access_password_hash || null,
    allowedEmailDomains: Array.isArray(row.allowed_email_domains) ? row.allowed_email_domains : [],
  }
}

export async function evaluateBoardViewerAccess(input: {
  admin: SupabaseClient
  board: Record<string, unknown> & { id?: string; project_id?: string; slug: string }
  getCookie: (name: string) => string | undefined
  viewerUser?: { id: string; email?: string | null; email_confirmed_at?: string | null } | null
  ownerUserId?: string | null
}): Promise<
  | { allowed: true; accessMode: EffectiveBoardAccessMode; isOwner: boolean }
  | { allowed: false; reason: 'not_found' }
  | { allowed: false; reason: 'locked'; accessMode: RestrictedBoardAccessMode }
> {
  if (!isBoardPubliclyAccessible(input.board)) {
    return { allowed: false, reason: 'not_found' }
  }

  let resolvedOwnerId = input.ownerUserId ?? null
  if (!resolvedOwnerId && input.viewerUser && input.board.project_id) {
    const { data: proj } = await input.admin
      .from('projects')
      .select('owner_user_id')
      .eq('id', input.board.project_id)
      .maybeSingle()
    resolvedOwnerId = proj?.owner_user_id || null
  }

  const isOwner = Boolean(input.viewerUser?.id && resolvedOwnerId && input.viewerUser.id === resolvedOwnerId)
  const { accessMode, passwordHash, allowedEmailDomains } = await loadBoardAccessConfig(
    input.admin,
    input.board,
  )

  if (!isRestrictedBoardAccessMode(accessMode) || isOwner) {
    return { allowed: true, accessMode, isOwner }
  }

  // Confirmed signed-in account matching domain_allowlist unlocks automatically
  if (
    accessMode === 'domain_allowlist' &&
    input.viewerUser?.email &&
    input.viewerUser.email_confirmed_at &&
    isEmailDomainAllowed(input.viewerUser.email, allowedEmailDomains)
  ) {
    return { allowed: true, accessMode, isOwner: false }
  }

  // Verified SSO cookie unlocks jwt_only, password, and (when domain matches) domain_allowlist
  const ssoPayload = verifyBoardCookiePayload<{
    slug?: string
    verified?: boolean
    email?: string
  }>(input.getCookie(boardSsoCookieName(input.board.slug)), input.board.slug)

  if (ssoPayload?.verified === true) {
    if (
      accessMode !== 'domain_allowlist' ||
      (typeof ssoPayload.email === 'string' && isEmailDomainAllowed(ssoPayload.email, allowedEmailDomains))
    ) {
      return { allowed: true, accessMode, isOwner: false }
    }
  }

  if (accessMode !== 'jwt_only') {
    const unlockPayload = verifyBoardCookiePayload<{
      slug?: string
      mode?: string
      pwdFp?: string
      email?: string
    }>(input.getCookie(boardUnlockCookieName(input.board.slug)), input.board.slug)

    if (unlockPayload && unlockPayload.mode === accessMode) {
      if (
        accessMode === 'password' &&
        unlockPayload.pwdFp === boardPasswordFingerprint(passwordHash)
      ) {
        return { allowed: true, accessMode, isOwner: false }
      }
      if (
        accessMode === 'domain_allowlist' &&
        typeof unlockPayload.email === 'string' &&
        isEmailDomainAllowed(unlockPayload.email, allowedEmailDomains)
      ) {
        return { allowed: true, accessMode, isOwner: false }
      }
    }
  }

  return { allowed: false, reason: 'locked', accessMode }
}
