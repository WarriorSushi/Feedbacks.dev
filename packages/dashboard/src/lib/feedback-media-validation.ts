import { createHash } from 'node:crypto'
import sharp from 'sharp'

export const MAX_SCREENSHOT_SIZE = 3 * 1024 * 1024
export const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024
const MAX_IMAGE_PIXELS = 25_000_000

export type SafeImageMime = 'image/png' | 'image/jpeg' | 'image/webp'
export type ImageOutputMode = 'compat' | 'webp'

const DEFAULT_MAX_IMAGE_DIMENSION = 1920

export interface ValidatedFeedbackMedia {
  buffer: Buffer
  mimeType: SafeImageMime
  extension: 'png' | 'jpg' | 'webp'
  safeFilename: string
  sha256: string
  size: number
}

function detectedImageMime(buffer: Buffer): SafeImageMime | null {
  if (
    buffer.length >= 8
    && buffer[0] === 0x89
    && buffer.subarray(1, 4).toString('ascii') === 'PNG'
    && buffer[4] === 0x0d
    && buffer[5] === 0x0a
    && buffer[6] === 0x1a
    && buffer[7] === 0x0a
  ) return 'image/png'
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

function extensionForMime(mimeType: SafeImageMime): 'png' | 'jpg' | 'webp' {
  if (mimeType === 'image/webp') return 'webp'
  return mimeType === 'image/png' ? 'png' : 'jpg'
}

export function normalizeFeedbackFilename(value: string, mimeType: SafeImageMime): string {
  const ext = extensionForMime(mimeType)
  const fallback = `attachment.${ext}`
  const base = value
    .normalize('NFKC')
    .replace(/[\/\\]/g, '-')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^A-Za-z0-9._ -]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
  const stem = (base || fallback)
    .replace(/\.[^.]+$/, '')
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, 90) || 'attachment'
  return `${stem}.${ext}`
}

export async function validateAndSanitizeFeedbackImage({
  buffer,
  claimedMimeType,
  originalFilename,
  maxBytes,
  outputMode = 'compat',
  maxDimension = DEFAULT_MAX_IMAGE_DIMENSION,
}: {
  buffer: Buffer
  claimedMimeType: string
  originalFilename: string
  maxBytes: number
  outputMode?: ImageOutputMode
  maxDimension?: number
}): Promise<ValidatedFeedbackMedia> {
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error(`File must be between 1 byte and ${Math.round(maxBytes / 1024 / 1024)}MB`)
  }

  const detectedMimeType = detectedImageMime(buffer)
  if (!detectedMimeType || detectedMimeType !== claimedMimeType) {
    throw new Error('File contents do not match the declared PNG, JPEG, or WebP type')
  }

  const image = sharp(buffer, { failOn: 'warning', limitInputPixels: MAX_IMAGE_PIXELS })
  const metadata = await image.metadata()
  if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
    throw new Error('Image dimensions are invalid or exceed 25 megapixels')
  }

  // Re-encoding strips EXIF, embedded thumbnails, profiles, and trailing payloads.
  const resized = image
    .rotate()
    .resize({
      width: maxDimension,
      height: maxDimension,
      fit: 'inside',
      withoutEnlargement: true,
    })

  let sanitized: Buffer
  let outputMimeType: SafeImageMime

  if (outputMode === 'webp') {
    sanitized = await resized.clone().webp({ quality: 85, effort: 5 }).toBuffer()
    outputMimeType = 'image/webp'
  } else if (detectedMimeType === 'image/jpeg') {
    sanitized = await resized.clone().jpeg({ quality: 84, mozjpeg: true }).toBuffer()
    outputMimeType = 'image/jpeg'
  } else {
    const [pngBuffer, stats] = await Promise.all([
      resized.clone().png({ compressionLevel: 9 }).toBuffer(),
      resized.clone().stats(),
    ])
    if (stats.isOpaque) {
      const jpegBuffer = await resized.clone().jpeg({ quality: 84, mozjpeg: true }).toBuffer()
      if (detectedMimeType === 'image/webp' || jpegBuffer.length < pngBuffer.length) {
        sanitized = jpegBuffer
        outputMimeType = 'image/jpeg'
      } else {
        sanitized = pngBuffer
        outputMimeType = 'image/png'
      }
    } else {
      sanitized = pngBuffer
      outputMimeType = 'image/png'
    }
  }

  const safeFilename = normalizeFeedbackFilename(originalFilename, outputMimeType)
  return {
    buffer: sanitized,
    mimeType: outputMimeType,
    extension: extensionForMime(outputMimeType),
    safeFilename,
    sha256: createHash('sha256').update(sanitized).digest('hex'),
    size: sanitized.length,
  }
}
