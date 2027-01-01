#!/usr/bin/env bash
set -euo pipefail

HOST="${KVM_HOST:-editoragent-vps}"
REMOTE_DIR="/opt/feedbacks-dev"
LOCAL_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "Syncing feedbacks.dev to ${HOST}:${REMOTE_DIR}..."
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

echo "Building and starting containers on ${HOST}..."
ssh "${HOST}" "cd ${REMOTE_DIR} && \
  if [ ! -f .env.production ]; then echo 'ERROR: Missing /opt/feedbacks-dev/.env.production'; exit 1; fi && \
  PROFILE_ARGS=''; \
  if grep -q '^CLOUDFLARE_TUNNEL_TOKEN=.\+' .env.production; then PROFILE_ARGS='--profile tunnel'; fi; \
  docker compose --env-file .env.production -f docker-compose.kvm.yml \$PROFILE_ARGS up -d --build --remove-orphans && \
  for i in \$(seq 1 30); do curl -sf http://127.0.0.1:3100/api/mcp >/dev/null && break; sleep 1; done && \
  echo '=== Live KVM Health ===' && \
  curl -s http://127.0.0.1:3100/api/mcp && echo '' && \
  CRON_SECRET_VAL=\$(grep '^CRON_SECRET=' .env.production | head -n 1 | cut -d= -f2- | tr -d '\"' | tr -d \"'\") && \
  if [ -n \"\${CRON_SECRET_VAL}\" ]; then \
    HEALTH_STATUS=\$(curl -sS -o /tmp/fb-health.json -w '%{http_code}' -H \"Authorization: Bearer \${CRON_SECRET_VAL}\" http://127.0.0.1:3100/api/internal/health || echo '000') && \
    HEALTH_FLAG=\$(node -e \"try{const d=JSON.parse(require('fs').readFileSync('/tmp/fb-health.json','utf8'));console.log(String(d.healthy))}catch{console.log('unknown')}\" 2>/dev/null || echo 'unknown') && \
    rm -f /tmp/fb-health.json && \
    echo \"Internal health: HTTP \${HEALTH_STATUS} healthy=\${HEALTH_FLAG}\"; \
  fi && \
  docker ps --filter 'name=feedbacks-' --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'"

echo "Running read-only production smoke checks..."
node "${LOCAL_DIR}/scripts/smoke-prod.mjs"
