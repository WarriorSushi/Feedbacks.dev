import assert from 'node:assert/strict'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cleanupFeedbackStorageForProjectIds } from '../../src/lib/feedback-storage-cleanup.ts'

test('cleanupFeedbackStorageForProjectIds removes referenced and orphaned board logos alongside media', async () => {
  const removed: Record<string, string[]> = {}
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'

  try {
    const fakeAdmin = {
      from(table: string) {
        return {
          select() {
            return {
              in() {
                if (table === 'feedback') {
                  return Promise.resolve({ data: [], error: null })
                }
                if (table === 'feedback_media') {
                  return {
                    is: () => Promise.resolve({
                      data: [{ bucket: 'feedback_screenshots', storage_path: 'p1/f1/shot.jpg' }],
                      error: null,
                    }),
                  }
                }
                if (table === 'product_updates') {
                  return Promise.resolve({
                    data: [{ image_path: 'p1/u1/banner.webp' }],
                    error: null,
                  })
                }
                if (table === 'public_board_settings') {
                  return Promise.resolve({
                    data: [{
                      branding: {
                        logoUrl: 'https://example.supabase.co/storage/v1/object/public/product_update_images/p1/board-logo/current.webp',
                      },
                    }],
                    error: null,
                  })
                }
                return Promise.resolve({ data: [], error: null })
              },
            }
          },
        }
      },
      storage: {
        from(bucket: string) {
          return {
            async list(prefix: string) {
              assert.equal(bucket, 'product_update_images')
              assert.equal(prefix, 'p1/board-logo')
              return {
                data: [{ name: 'current.webp' }, { name: 'orphan-old.png' }],
                error: null,
              }
            },
            async remove(paths: string[]) {
              removed[bucket] = (removed[bucket] || []).concat(paths)
              return { data: paths, error: null }
            },
          }
        },
      },
    } as unknown as SupabaseClient

    const counts = await cleanupFeedbackStorageForProjectIds(fakeAdmin, ['p1'])
    assert.equal(counts.screenshots, 1)
    assert.equal(counts.attachments, 0)
    assert.equal(counts.productUpdateImages, 3)
    assert.deepEqual(removed.feedback_screenshots, ['p1/f1/shot.jpg'])
    assert.deepEqual(removed.product_update_images?.sort(), [
      'p1/board-logo/current.webp',
      'p1/board-logo/orphan-old.png',
      'p1/u1/banner.webp',
    ])
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl
  }
})
