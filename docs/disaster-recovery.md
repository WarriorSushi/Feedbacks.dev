# Disaster Recovery Runbook (feedbacks.dev)

Production runs as a single Docker Compose stack on KVM VPS `editoragent-vps` (`/opt/feedbacks-dev`) behind Cloudflare Tunnel, backed by Supabase (Postgres + Storage), Resend, and Dodo Payments.

## 1. Architecture at a Glance

- **VPS Host:** `editoragent-vps` (`/opt/feedbacks-dev`)
- **Containers (`docker-compose.kvm.yml`):**
  - `feedbacks-web`: Next.js standalone server on `127.0.0.1:3100` (health checked via `/api/mcp`)
  - `feedbacks-cron`: Node 22 non-drifting UTC minute scheduler (`scripts/kvm-cron.mjs`)
  - `feedbacks-tunnel`: `cloudflared` tunnel connecting `app.feedbacks.dev`, `www.feedbacks.dev`, and `feedbacks.dev`
- **Stateful Services:** Supabase Postgres, Supabase Storage (`product_update_images`, `feedback_screenshots`, `feedback_attachments`), Resend (transactional email + bounce webhooks), Dodo Payments (billing).

## 2. `.env.production` Secrets Checklist (Names Only)

Store real values only in `/opt/feedbacks-dev/.env.production` (mode `600`) and your password manager:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_ORIGIN` (`https://app.feedbacks.dev`)
- `NEXT_PUBLIC_MARKETING_ORIGIN` (`https://www.feedbacks.dev`)
- `CLOUDFLARE_TUNNEL_TOKEN`
- `CRON_SECRET`
- `CRON_ALERT_EMAIL` (Resend recipient for exhausted cron alerts)
- `CRON_ALERT_WEBHOOK_URL` (optional Slack/Discord webhook for instant cron failure pings)
- `CRON_HEARTBEAT_URL` (optional external dead-man switch URL pinged every 5 minutes when `webhook_jobs` succeeds)
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `RESEND_WEBHOOK_SECRET`
- `DODO_PAYMENTS_ENVIRONMENT` (`test` or `live`)
- `DODO_PAYMENTS_API_KEY`
- `DODO_PAYMENTS_PRO_MONTHLY_PRODUCT_ID`
- `DODO_PAYMENTS_PRO_YEARLY_PRODUCT_ID` (optional)
- `DODO_PAYMENTS_WEBHOOK_SECRET`
- `INTEGRATION_ENCRYPTION_KEY` (required to decrypt stored webhook/captcha secrets)
- `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (optional)

## 3. Routine Deploy & 1-Command Rollback

- **Deploy:** `./scripts/deploy-kvm.sh`
  - Prints the deployed git commit SHA, waits up to 45s for `http://127.0.0.1:3100/api/mcp` readiness (dumping the last 60 container log lines and exiting non-zero on failure), checks `/api/internal/health`, and runs `node scripts/smoke-prod.mjs`.
- **Rollback to a previous commit:**
  ```bash
  git checkout <previous-known-good-sha>
  ./scripts/deploy-kvm.sh
  ```
  After confirming recovery, restore `main` and revert the offending commit cleanly.

## 4. Full VPS Rebuild From Scratch

1. Provision a fresh Ubuntu 22.04/24.04 host with Docker Engine, Docker Compose plugin, and SSH access (`editoragent-vps`).
2. Create `/opt/feedbacks-dev` and restore `.env.production` from your password manager (`chmod 600 /opt/feedbacks-dev/.env.production`).
3. Verify `CLOUDFLARE_TUNNEL_TOKEN` is valid in Cloudflare Zero Trust Dashboard (tunnel routes `app.feedbacks.dev`, `www.feedbacks.dev`, `feedbacks.dev` to `http://feedbacks-web:3000`).
4. Run `./scripts/deploy-kvm.sh` from a clean checkout of `main`.
5. Confirm all checks pass:
   - `docker ps --filter 'name=feedbacks-'` shows `feedbacks-web` (healthy), `feedbacks-cron` (up), `feedbacks-tunnel` (up).
   - `node scripts/smoke-prod.mjs` exits `0` (all 7 checks passing).
   - `GET /api/internal/health` with `Authorization: Bearer $CRON_SECRET` returns `HTTP 200` and `"healthy": true`.

## 5. Supabase Backup, Restore & Migrations

- **Daily backups:** Confirm automated daily backups in the Supabase project dashboard before major releases.
- **SQL migrations:** Stored sequentially in `sql/001_*.sql` through `sql/069_*.sql`.
  - Optional pending migration: `sql/069_private_feedback_media_webp.sql` allows `image/webp` in `feedback_screenshots` and `feedback_attachments`. Until applied, `POST /api/feedback` automatically falls back to resized MozJPEG/PNG.
- **Restore drill:** If restoring Postgres, re-verify `storage.buckets` MIME settings, confirm `api_idempotency_keys`, `webhook_jobs`, and `cron_runs` tables exist, and hit `/api/internal/health`.
- **Daily retention pruning:** `/api/cron/e2e-cleanup` (`04:00 UTC`) automatically prunes expired `api_idempotency_keys`, terminal (`succeeded`/`failed`) `webhook_jobs` older than 30 days, and `cron_runs` older than 90 days.

## 6. Alerting & External Dead-Man Switch

- **Cloudflare native alerts (active):** Tunnel Health, Origin Health, and Universal SSL alerts send email to the owner account.
- **Internal cron alerts:** `feedbacks-cron` sends Resend email (`CRON_ALERT_EMAIL`) and optional webhook (`CRON_ALERT_WEBHOOK_URL`) when a daily job exhausts 3 retries or `webhook_jobs` fails 5 times in a row.
- **External dead-man switch:** Set `CRON_HEARTBEAT_URL` in `/opt/feedbacks-dev/.env.production` (e.g., Healthchecks.io / Better Stack heartbeat ping with a 15-minute grace window) and recreate `feedbacks-cron`:
  ```bash
  ssh editoragent-vps "cd /opt/feedbacks-dev && docker compose --env-file .env.production -f docker-compose.kvm.yml up -d --force-recreate feedbacks-cron"
  ```
  If the entire VPS hangs or loses networking, the external monitor pages you even when `feedbacks-cron` cannot run.
