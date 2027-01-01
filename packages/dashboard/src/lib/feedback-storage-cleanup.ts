import type { SupabaseClient } from '@supabase/supabase-js'

type FeedbackStorageRow = {
  screenshot_url: string | null
  attachments: unknown
}

export type FeedbackStoragePaths = {
  screenshots: string[]
  attachments: string[]
}

const SCREENSHOT_BUCKET = 'feedback_screenshots'
const ATTACHMENT_BUCKET = 'feedback_attachments'
const PRODUCT_UPDATE_BUCKET = 'product_update_images'
const REMOVE_BATCH_SIZE = 100

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)))
}

export function extractStoragePathFromPublicUrl(
  publicUrl: string | null | undefined,
  bucket: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
) {
  if (!publicUrl) return null

  try {
    const parsed = new URL(publicUrl)
    if (supabaseUrl) {
      const expectedOrigin = new URL(supabaseUrl).origin
      if (parsed.origin !== expectedOrigin) return null
    }

    const prefix = `/storage/v1/object/public/${bucket}/`
    if (!parsed.pathname.startsWith(prefix)) return null

    return decodeURIComponent(parsed.pathname.slice(prefix.length))
  } catch {
    return null
  }
}

export function collectFeedbackStoragePaths(
  rows: FeedbackStorageRow[],
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): FeedbackStoragePaths {
  const screenshots: string[] = []
  const attachments: string[] = []

  for (const row of rows) {
    const screenshotPath = extractStoragePathFromPublicUrl(row.screenshot_url, SCREENSHOT_BUCKET, supabaseUrl)
    if (screenshotPath) screenshots.push(screenshotPath)

    if (!Array.isArray(row.attachments)) continue
    for (const attachment of row.attachments) {
      if (!attachment || typeof attachment !== 'object') continue
      const url = 'url' in attachment && typeof attachment.url === 'string' ? attachment.url : null
      const attachmentPath = extractStoragePathFromPublicUrl(url, ATTACHMENT_BUCKET, supabaseUrl)
      if (attachmentPath) attachments.push(attachmentPath)
    }
  }

  return {
    screenshots: unique(screenshots),
    attachments: unique(attachments),
  }
}

async function removeBucketObjects(admin: SupabaseClient, bucket: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
    const batch = paths.slice(i, i + REMOVE_BATCH_SIZE)
    const { error } = await admin.storage.from(bucket).remove(batch)
    if (error) throw error
  }
}

export async function cleanupFeedbackStorageForProjectIds(admin: SupabaseClient, projectIds: string[]) {
  const ids = unique(projectIds)
  if (ids.length === 0) return { screenshots: 0, attachments: 0, productUpdateImages: 0 }

  const { data, error } = await admin
    .from('feedback')
    .select('screenshot_url, attachments')
    .in('project_id', ids)

  if (error) throw error

  const paths = collectFeedbackStoragePaths((data ?? []) as FeedbackStorageRow[])
  const { data: mediaRows, error: mediaError } = await admin
    .from('feedback_media')
    .select('bucket, storage_path')
    .in('project_id', ids)
    .is('deleted_at', null)
  if (mediaError && !mediaError.message.includes("Could not find the table 'public.feedback_media'")) {
    throw mediaError
  }

  const privateScreenshots = unique((mediaRows ?? [])
    .filter((row) => row.bucket === SCREENSHOT_BUCKET)
    .map((row) => row.storage_path))
  const privateAttachments = unique((mediaRows ?? [])
    .filter((row) => row.bucket === ATTACHMENT_BUCKET)
    .map((row) => row.storage_path))
  const screenshotPaths = unique([...paths.screenshots, ...privateScreenshots])
  const attachmentPaths = unique([...paths.attachments, ...privateAttachments])
  const { data: updateRows, error: updatesError } = await admin
    .from('product_updates')
    .select('image_path')
    .in('project_id', ids)
  if (updatesError) throw updatesError

  const boardLogoPaths: string[] = []
  try {
    const { data: boardRows, error: boardError } = await admin
      .from('public_board_settings')
      .select('branding')
      .in('project_id', ids)
    if (boardError && !boardError.message.includes("Could not find the table 'public.public_board_settings'")) {
      throw boardError
    }
    for (const row of boardRows ?? []) {
      const branding = row?.branding && typeof row.branding === 'object' ? row.branding as Record<string, unknown> : null
      const logoUrl = branding && typeof branding.logoUrl === 'string' ? branding.logoUrl : null
      const logoPath = extractStoragePathFromPublicUrl(logoUrl, PRODUCT_UPDATE_BUCKET)
      if (logoPath) boardLogoPaths.push(logoPath)
    }
  } catch (boardCleanupErr) {
    console.warn('Unable to inspect public_board_settings logos for cleanup:', boardCleanupErr)
  }

  for (const projectId of ids) {
    try {
      const { data: listed } = await admin.storage
        .from(PRODUCT_UPDATE_BUCKET)
        .list(`${projectId}/board-logo`, { limit: 1000 })
      for (const item of listed ?? []) {
        if (item?.name) boardLogoPaths.push(`${projectId}/board-logo/${item.name}`)
      }
    } catch (listErr) {
      console.warn(`Unable to list board-logo orphans for project ${projectId}:`, listErr)
    }
  }

  const updatePaths = unique([
    ...(updateRows ?? []).map((row) => typeof row.image_path === 'string' ? row.image_path : ''),
    ...boardLogoPaths,
  ])

  await removeBucketObjects(admin, SCREENSHOT_BUCKET, screenshotPaths)
  await removeBucketObjects(admin, ATTACHMENT_BUCKET, attachmentPaths)
  await removeBucketObjects(admin, PRODUCT_UPDATE_BUCKET, updatePaths)

  return {
    screenshots: screenshotPaths.length,
    attachments: attachmentPaths.length,
    productUpdateImages: updatePaths.length,
  }
}

export async function cleanupFeedbackStorageForFeedbackIds(admin: SupabaseClient, feedbackIds: string[]) {
  const ids = unique(feedbackIds)
  if (ids.length === 0) return { screenshots: 0, attachments: 0 }

  const { data, error } = await admin
    .from('feedback')
    .select('screenshot_url, attachments')
    .in('id', ids)

  if (error) throw error

  const paths = collectFeedbackStoragePaths((data ?? []) as FeedbackStorageRow[])
  const { data: mediaRows, error: mediaError } = await admin
    .from('feedback_media')
    .select('bucket, storage_path')
    .in('feedback_id', ids)
    .is('deleted_at', null)
  if (mediaError && !mediaError.message.includes("Could not find the table 'public.feedback_media'")) {
    throw mediaError
  }

  const screenshotPaths = unique([
    ...paths.screenshots,
    ...(mediaRows ?? [])
      .filter((row) => row.bucket === SCREENSHOT_BUCKET)
      .map((row) => row.storage_path),
  ])
  const attachmentPaths = unique([
    ...paths.attachments,
    ...(mediaRows ?? [])
      .filter((row) => row.bucket === ATTACHMENT_BUCKET)
      .map((row) => row.storage_path),
  ])

  await removeBucketObjects(admin, SCREENSHOT_BUCKET, screenshotPaths)
  await removeBucketObjects(admin, ATTACHMENT_BUCKET, attachmentPaths)

  return {
    screenshots: screenshotPaths.length,
    attachments: attachmentPaths.length,
  }
}

export async function cleanupFeedbackStorageForUserProjects(admin: SupabaseClient, userId: string) {
  const { data, error } = await admin
    .from('projects')
    .select('id')
    .eq('owner_user_id', userId)

  if (error) throw error

  const projectIds = (data ?? [])
    .map((project) => (typeof project.id === 'string' ? project.id : null))
    .filter((id): id is string => Boolean(id))

  return cleanupFeedbackStorageForProjectIds(admin, projectIds)
}
