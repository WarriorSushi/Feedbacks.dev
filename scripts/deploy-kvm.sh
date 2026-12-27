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
  docker ps --filter 'name=feedbacks-' --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'"
