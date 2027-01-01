#!/usr/bin/env bash
set -euo pipefail

HOST="${KVM_HOST:-editoragent-vps}"
REMOTE_DIR="/opt/feedbacks-dev"
LOCAL_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY_SHA="$(git -C "${LOCAL_DIR}" rev-parse --short HEAD 2>/dev/null || echo unknown)"

echo "Syncing feedbacks.dev (${DEPLOY_SHA}) to ${HOST}:${REMOTE_DIR}..."
ssh "${HOST}" "mkdir -p ${REMOTE_DIR}"

rsync -az --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '.next' \
  --exclude '.vercel' \
  --exclude '.env*' \
  --exclude 'playwright-report' \
  --exclude 'test-results' \
  --exclude 'archived_project' \
  "${LOCAL_DIR}/" "${HOST}:${REMOTE_DIR}/"

echo "Building and starting containers on ${HOST} (commit ${DEPLOY_SHA})..."
ssh "${HOST}" "cd ${REMOTE_DIR} && \
  if [ ! -f .env.production ]; then echo 'ERROR: Missing /opt/feedbacks-dev/.env.production'; exit 1; fi && \
  PROFILE_ARGS=''; \
  if grep -q '^CLOUDFLARE_TUNNEL_TOKEN=.\+' .env.production; then PROFILE_ARGS='--profile tunnel'; fi; \
  docker compose --env-file .env.production -f docker-compose.kvm.yml \$PROFILE_ARGS up -d --build --remove-orphans && \
  READY=0; \
  for i in \$(seq 1 45); do \
    if curl -sf --max-time 2 http://127.0.0.1:3100/api/mcp >/dev/null; then READY=1; break; fi; \
    sleep 1; \
  done && \
  if [ \"\$READY\" -ne 1 ]; then \
    echo 'ERROR: feedbacks-web failed readiness check after 45s' >&2; \
    docker logs --tail 60 feedbacks-web >&2 || true; \
    exit 1; \
  fi && \
  docker restart feedbacks-cron >/dev/null && \
  echo '=== Live KVM Health (commit ${DEPLOY_SHA}) ===' && \
  curl -s http://127.0.0.1:3100/api/mcp && echo '' && \
  CRON_SECRET_VAL=\$(grep '^CRON_SECRET=' .env.production | head -n 1 | cut -d= -f2- | tr -d '\"' | tr -d \"'\") && \
  if [ -n \"\${CRON_SECRET_VAL}\" ]; then \
    HEALTH_STATUS=\$(curl -sS -o /tmp/fb-health.json -w '%{http_code}' -H \"Authorization: Bearer \${CRON_SECRET_VAL}\" http://127.0.0.1:3100/api/internal/health || echo '000') && \
    HEALTH_FLAG=\$(grep -o '\"healthy\":[^,}]*' /tmp/fb-health.json | head -n 1 | cut -d: -f2 || echo 'unknown') && \
    rm -f /tmp/fb-health.json && \
    echo \"Internal health: HTTP \${HEALTH_STATUS} healthy=\${HEALTH_FLAG}\"; \
  fi && \
  docker ps --filter 'name=feedbacks-' --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'"

echo "Running read-only production smoke checks..."
node "${LOCAL_DIR}/scripts/smoke-prod.mjs"
