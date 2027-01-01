-- Idempotent migration: allow compact WebP uploads in private feedback media buckets.
-- Apply in Supabase SQL Editor when ready; POST /api/feedback falls back to JPEG/PNG automatically until applied.

update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id in ('feedback_screenshots', 'feedback_attachments');
