import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import {
  normalizeFeedbackFilename,
  validateAndSanitizeFeedbackImage,
} from '../../src/lib/feedback-media-validation.ts'

test('normalizes path-like and unicode filenames to a safe image filename', () => {
  assert.equal(normalizeFeedbackFilename('../../résumé<script>.pdf', 'image/png'), 'r-sum--script-.png')
})

test('rejects declared image MIME when magic bytes do not match', async () => {
  await assert.rejects(
    validateAndSanitizeFeedbackImage({
      buffer: Buffer.from('%PDF-1.7'),
      claimedMimeType: 'image/png',
      originalFilename: 'fake.png',
      maxBytes: 1024,
    }),
    /contents do not match/i,
  )
})

test('re-encodes a valid image and returns an integrity hash', async () => {
  const source = await sharp({
    create: {
      width: 3,
      height: 2,
      channels: 4,
      background: { r: 30, g: 100, b: 180, alpha: 1 },
    },
  }).png().withMetadata({ orientation: 6 }).toBuffer()

  const result = await validateAndSanitizeFeedbackImage({
    buffer: source,
    claimedMimeType: 'image/png',
    originalFilename: 'capture.png',
    maxBytes: 1024 * 1024,
  })

  assert.equal(result.mimeType, 'image/png')
  assert.equal(result.sha256.length, 64)
  assert.equal(result.safeFilename, 'capture.png')
  const metadata = await sharp(result.buffer).metadata()
  assert.equal(metadata.orientation, undefined)
})

test('rejects spoofed WebP MIME when magic bytes do not match', async () => {
  await assert.rejects(
    validateAndSanitizeFeedbackImage({
      buffer: Buffer.from('not-a-webp-image'),
      claimedMimeType: 'image/webp',
      originalFilename: 'fake.webp',
      maxBytes: 1024,
    }),
    /contents do not match/i,
  )
})

test('outputMode webp converts PNG, JPEG, and WebP inputs to WebP and caps dimensions at 1920px', async () => {
  const widePng = await sharp({
    create: {
      width: 2400,
      height: 1200,
      channels: 4,
      background: { r: 52, g: 107, b: 203, alpha: 1 },
    },
  }).png().toBuffer()

  const wideJpeg = await sharp({
    create: {
      width: 2200,
      height: 1100,
      channels: 3,
      background: { r: 180, g: 70, b: 95 },
    },
  }).jpeg().toBuffer()

  const webpInput = await sharp({
    create: {
      width: 800,
      height: 600,
      channels: 3,
      background: { r: 20, g: 140, b: 120 },
    },
  }).webp().toBuffer()

  for (const [buffer, claimedMimeType, originalFilename, expectedMax] of [
    [widePng, 'image/png', 'banner.png', 1920],
    [wideJpeg, 'image/jpeg', 'photo.jpg', 1920],
    [webpInput, 'image/webp', 'release.webp', 800],
  ] as const) {
    const result = await validateAndSanitizeFeedbackImage({
      buffer,
      claimedMimeType,
      originalFilename,
      maxBytes: 5 * 1024 * 1024,
      outputMode: 'webp',
    })
    assert.equal(result.mimeType, 'image/webp')
    assert.equal(result.extension, 'webp')
    assert.ok(result.safeFilename.endsWith('.webp'))
    const meta = await sharp(result.buffer).metadata()
    assert.equal(meta.format, 'webp')
    assert.ok((meta.width || 0) <= expectedMax)
    assert.ok((meta.height || 0) <= expectedMax)
  }
})

test('outputMode compat downscales oversized opaque PNG to smaller MozJPEG, keeps alpha PNG, and converts WebP', async () => {
  // Smooth photographic-style RGB gradient so PNG is much larger than MozJPEG.
  const width = 2000
  const height = 1000
  const raw = Buffer.alloc(width * height * 3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3
      raw[i] = Math.round(128 + 127 * Math.sin(x / 37 + y / 53))
      raw[i + 1] = Math.round(128 + 127 * Math.cos(x / 29 - y / 41))
      raw[i + 2] = Math.round(128 + 127 * Math.sin((x + y) / 61))
    }
  }
  const gradientOpaquePng = await sharp(raw, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer()

  const compatFromPng = await validateAndSanitizeFeedbackImage({
    buffer: gradientOpaquePng,
    claimedMimeType: 'image/png',
    originalFilename: 'retina-shot.png',
    maxBytes: 10 * 1024 * 1024,
    outputMode: 'compat',
  })
  assert.equal(compatFromPng.mimeType, 'image/jpeg')
  assert.equal(compatFromPng.extension, 'jpg')
  assert.ok(compatFromPng.size < gradientOpaquePng.length, 'MozJPEG should be smaller than large opaque PNG')
  const pngMeta = await sharp(compatFromPng.buffer).metadata()
  assert.ok((pngMeta.width || 0) <= 1920)

  const transparentPng = await sharp({
    create: {
      width: 64,
      height: 64,
      channels: 4,
      background: { r: 240, g: 120, b: 140, alpha: 0.4 },
    },
  }).png().toBuffer()

  const compatFromAlpha = await validateAndSanitizeFeedbackImage({
    buffer: transparentPng,
    claimedMimeType: 'image/png',
    originalFilename: 'alpha-badge.png',
    maxBytes: 1024 * 1024,
    outputMode: 'compat',
  })
  assert.equal(compatFromAlpha.mimeType, 'image/png')
  assert.equal(compatFromAlpha.extension, 'png')

  const opaqueWebp = await sharp({
    create: {
      width: 400,
      height: 300,
      channels: 3,
      background: { r: 40, g: 80, b: 160 },
    },
  }).webp().toBuffer()

  const compatFromWebp = await validateAndSanitizeFeedbackImage({
    buffer: opaqueWebp,
    claimedMimeType: 'image/webp',
    originalFilename: 'upload.webp',
    maxBytes: 1024 * 1024,
    outputMode: 'compat',
  })
  assert.equal(compatFromWebp.mimeType, 'image/jpeg')
  assert.equal(compatFromWebp.extension, 'jpg')
})
