import { createHash, createHmac } from 'node:crypto'

export const BOARD_SUBMIT_IP_LIMIT = 5
export const BOARD_SUBMIT_IP_WINDOW_MINUTES = 5

export const BOARD_SUBMIT_GLOBAL_LIMIT = 20
export const BOARD_SUBMIT_GLOBAL_WINDOW_SECONDS = 600

export const BOARD_WEBHOOK_INSTANT_LIMIT = 5
export const BOARD_WEBHOOK_INSTANT_WINDOW_SECONDS = 600

export const OWNER_INSTANT_EMAIL_LIMIT = 3
export const OWNER_INSTANT_EMAIL_WINDOW_SECONDS = 3600
export const OWNER_INSTANT_EMAIL_DAILY_LIMIT = 6
export const OWNER_INSTANT_EMAIL_DAILY_WINDOW_SECONDS = 86400
export const OWNER_HOURLY_ROLLUP_DAILY_LIMIT = 3
export const OWNER_HOURLY_ROLLUP_WINDOW_SECONDS = 86400

export const BOARD_VOTER_OTP_SEND_EMAIL_LIMIT = 3
export const BOARD_VOTER_OTP_SEND_BOARD_LIMIT = 20
export const BOARD_VOTER_OTP_VERIFY_EMAIL_LIMIT = 5
export const BOARD_VOTER_OTP_WINDOW_SECONDS = 600

export const SIGNAL_ACTOR_DEDUPE_WINDOW_SECONDS = 86400
export const SIGNAL_BURST_INCREMENT_LIMIT = 5
export const SIGNAL_BURST_WINDOW_SECONDS = 600

export const MRR_PROVIDER_LOOKUP_LIMIT_PER_HOUR = 30

export const CAPTURE_LINK_GLOBAL_LIMIT = 25
export const CAPTURE_LINK_GLOBAL_WINDOW_SECONDS = 600

export const MEDIA_UPLOAD_IP_LIMIT = 5
export const MEDIA_UPLOAD_IP_WINDOW_MINUTES = 10
export const MEDIA_UPLOAD_PROJECT_LIMIT = 30
export const MEDIA_UPLOAD_PROJECT_WINDOW_SECONDS = 600

export const BOARD_VOTE_GLOBAL_LIMIT = 120
export const BOARD_VOTE_GLOBAL_WINDOW_SECONDS = 60
export const BOARD_VOTE_ITEM_IP_LIMIT = 3
export const BOARD_VOTE_ITEM_IP_WINDOW_MINUTES = 60

export const BOARD_SUBSCRIBE_GLOBAL_LIMIT = 30
export const BOARD_SUBSCRIBE_GLOBAL_WINDOW_SECONDS = 600

export const BOARD_REPORT_GLOBAL_LIMIT = 20
export const BOARD_REPORT_GLOBAL_WINDOW_SECONDS = 600

export const BOARD_SUGGESTIONS_IP_LIMIT = 40
export const BOARD_SUGGESTIONS_IP_WINDOW_MINUTES = 1

export const BOARD_READ_IP_LIMIT = 60
export const BOARD_READ_IP_WINDOW_MINUTES = 1

export const BOARD_UNLOCK_PWD_GLOBAL_LIMIT = 30
export const BOARD_UNLOCK_PWD_GLOBAL_WINDOW_SECONDS = 300

export const BOARD_OTP_SEND_EMAIL_GLOBAL_LIMIT = 3
export const BOARD_OTP_SEND_EMAIL_GLOBAL_WINDOW_SECONDS = 600
export const BOARD_OTP_SEND_BOARD_GLOBAL_LIMIT = 15
export const BOARD_OTP_SEND_BOARD_GLOBAL_WINDOW_SECONDS = 600
export const BOARD_OTP_VERIFY_EMAIL_GLOBAL_LIMIT = 5
export const BOARD_OTP_VERIFY_EMAIL_GLOBAL_WINDOW_SECONDS = 600

export function buildSignalActorFingerprint(input: {
  ip?: string | null
  email?: string | null
  salt?: string | null
}): string {
  const cleanEmail = input.email ? input.email.trim().toLowerCase() : ''
  const cleanIp = input.ip ? input.ip.trim().toLowerCase() : ''
  const identity = cleanEmail ? `email:${cleanEmail}` : cleanIp ? `ip:${cleanIp}` : 'anonymous'
  const secret =
    input.salt?.trim() ||
    process.env.RATE_LIMIT_HMAC_SECRET?.trim() ||
    process.env.VOTE_HMAC_SECRET?.trim() ||
    'signal-actor'

  if (!secret || secret === 'signal-actor') {
    return createHash('sha256').update(`signal-actor\n${identity}`).digest('hex').slice(0, 32)
  }
  return createHmac('sha256', secret).update(`signal-actor\n${identity}`).digest('hex').slice(0, 32)
}

export function getNextEightHourDigestIso(nowMs: number = Date.now()): string {
  const next = new Date(nowMs)
  const currentHour = next.getUTCHours()
  const nextSlotHour = (Math.floor(currentHour / 8) + 1) * 8
  next.setUTCMinutes(0, 0, 0)
  if (nextSlotHour >= 24) {
    next.setUTCDate(next.getUTCDate() + 1)
    next.setUTCHours(0, 0, 0, 0)
  } else {
    next.setUTCHours(nextSlotHour, 0, 0, 0)
  }
  return next.toISOString()
}
