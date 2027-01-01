import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { publicImageUrl } from '@/lib/product-update-service'
import { readRequestBodyWithLimit, RequestBodyTooLargeError } from '@/lib/request-body-limit'

const MAX_LOGO_UPLOAD_BYTES = 4 * 1024 * 1024
const MAX_LOGO_PIXELS = 25_000_000
const LOGO_TARGET_DIM = 256
const HEADERS = { 'Cache-Control': 'no-store' }

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error

  let bytes: Uint8Array
  try {
    bytes = await readRequestBodyWithLimit(request, MAX_LOGO_UPLOAD_BYTES)
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof RequestBodyTooLargeError
            ? 'Logo file exceeds 4 MB.'
            : 'Unable to read logo image.',
      },
      { status: 413, headers: HEADERS },
    )
  }

  if (bytes.length === 0) {
    return NextResponse.json({ error: 'Logo file is empty.' }, { status: 400, headers: HEADERS })
  }

  const rawBuffer = Buffer.from(bytes)
  let optimizedWebp: Buffer
  let optimizedPng: Buffer
  try {
    const base = sharp(rawBuffer, { failOn: 'warning', limitInputPixels: MAX_LOGO_PIXELS })
    const metadata = await base.metadata()
    const allowedFormats = new Set(['png', 'jpeg', 'webp', 'gif', 'avif'])
    if (
      !metadata.format ||
      !allowedFormats.has(metadata.format) ||
      !metadata.width ||
      !metadata.height ||
      metadata.width * metadata.height > MAX_LOGO_PIXELS
    ) {
      return NextResponse.json(
        { error: 'Use a valid PNG, JPEG, WebP, GIF, or AVIF image up to 4 MB.' },
        { status: 400, headers: HEADERS },
      )
    }

    const resized = base
      .rotate()
      .resize({
        width: LOGO_TARGET_DIM,
        height: LOGO_TARGET_DIM,
        fit: 'inside',
        withoutEnlargement: true,
      })

    optimizedWebp = await resized.clone().webp({ quality: 88, effort: 6 }).toBuffer()
    optimizedPng = await resized.clone().png({ compressionLevel: 9 }).toBuffer()
  } catch {
    return NextResponse.json(
      { error: 'Use a valid PNG, JPEG, WebP, GIF, or AVIF image up to 4 MB.' },
      { status: 400, headers: HEADERS },
    )
  }

  // Prefer ultra-compact WebP; fall back cleanly to optimized PNG if bucket policy restricts MIME types.
  const webpPath = `${id}/board-logo/${crypto.randomUUID()}.webp`
  const webpUpload = await auth.admin.storage
    .from('product_update_images')
    .upload(webpPath, optimizedWebp, { contentType: 'image/webp', upsert: false })

  if (!webpUpload.error) {
    return NextResponse.json(
      {
        logoUrl: publicImageUrl(auth.admin, webpPath),
        mimeType: 'image/webp',
        size: optimizedWebp.length,
      },
      { headers: HEADERS },
    )
  }

  const pngPath = `${id}/board-logo/${crypto.randomUUID()}.png`
  const pngUpload = await auth.admin.storage
    .from('product_update_images')
    .upload(pngPath, optimizedPng, { contentType: 'image/png', upsert: false })

  if (pngUpload.error) {
    console.error('Unable to upload board brand logo', pngUpload.error)
    return NextResponse.json(
      { error: 'Logo storage is temporarily unavailable. Please try again or paste an HTTPS logo URL.' },
      { status: 500, headers: HEADERS },
    )
  }

  return NextResponse.json(
    {
      logoUrl: publicImageUrl(auth.admin, pngPath),
      mimeType: 'image/png',
      size: optimizedPng.length,
    },
    { headers: HEADERS },
  )
}
