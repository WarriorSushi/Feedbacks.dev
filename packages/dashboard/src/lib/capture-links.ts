export interface CaptureLinkMediaRow {
  id: string
  feedback_id: string
  project_id: string
  kind: 'screenshot'
  bucket: 'feedback_screenshots'
  storage_path: string
  original_filename: string
  safe_filename: string
  mime_type: string
  size_bytes: number
  sha256: string
  scan_status: 'clean'
  scanned_at: string
}

export function sanitizeCapturePageUrl(
  raw: unknown,
): { ok: true; url: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, url: null }
  if (typeof raw !== 'string') return { ok: false, error: 'Page URL must be a valid http(s) URL.' }
  const trimmed = raw.trim().slice(0, 500)
  if (!trimmed) return { ok: true, url: null }

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  const candidate = hasScheme ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Page URL must start with https:// or http://.' }
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { ok: false, error: 'Enter a valid page URL (for example, https://app.example.com).' }
    }
    return { ok: true, url: parsed.toString().slice(0, 500) }
  } catch {
    return { ok: false, error: 'Enter a valid page URL (for example, https://app.example.com).' }
  }
}

export function buildCaptureLinkMediaRow(input: {
  mediaId: string
  feedbackId: string
  projectId: string
  storagePath: string
  safeFilename: string
  mimeType: string
  sizeBytes: number
  sha256: string
  scannedAt: string
}): CaptureLinkMediaRow {
  return {
    id: input.mediaId,
    feedback_id: input.feedbackId,
    project_id: input.projectId,
    kind: 'screenshot',
    bucket: 'feedback_screenshots',
    storage_path: input.storagePath,
    original_filename: 'capture-link-screenshot',
    safe_filename: input.safeFilename,
    mime_type: input.mimeType,
    size_bytes: input.sizeBytes,
    sha256: input.sha256,
    scan_status: 'clean',
    scanned_at: input.scannedAt,
  }
}
