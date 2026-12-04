#!/usr/bin/env bash
set -euo pipefail

# Skrip pembaruan aplikasi produksi yang aman di VPS:
# 1. Backup database otomatis sebelum update
# 2. Tarik kode terbaru dari Git (fast-forward only)
# 3. Rebuild image & restart container tanpa menghapus volume data
# 4. Verifikasi endpoint kesehatan (/api/health)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if [ ! -f ".env" ]; then
  echo "ERROR: File .env belum ditemukan di $PROJECT_ROOT" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source ".env"
set +a

COMPOSE_CMD=(docker compose -f docker-compose.yml)
if [ "${USE_PROD_CADDY:-false}" = "true" ]; then
  COMPOSE_CMD+=(-f docker-compose.prod.yml)
fi
if [ "${USE_CLOUDFLARE_TUNNEL:-false}" = "true" ]; then
  COMPOSE_CMD+=(-f docker-compose.tunnel.yml)
fi

BRANCH="${DEPLOY_BRANCH:-main}"

echo "[deploy] 1/4 Mencadangkan database sebelum pembaruan..."
mkdir -p backups
BACKUP_PATH="backups/apotek_db_predeploy_$(date +"%Y%m%d_%H%M%S").sql.gz"
"${COMPOSE_CMD[@]}" exec -T postgres pg_dump -U "${POSTGRES_USER:-apotek}" -d "${POSTGRES_DB:-apotek_db}" --no-owner --no-acl | gzip -9 > "$BACKUP_PATH"
gzip -t "$BACKUP_PATH"
echo "[deploy] Backup tersimpan di $BACKUP_PATH"

echo "[deploy] 2/4 Menarik pembaruan kode dari branch '$BRANCH'..."
git pull --ff-only origin "$BRANCH"

echo "[deploy] 3/4 Membangun ulang image & menyalakan container..."
"${COMPOSE_CMD[@]}" up -d --build

echo "[deploy] 4/4 Menunggu verifikasi kesehatan /api/health..."
for i in $(seq 1 24); do
  if "${COMPOSE_CMD[@]}" exec -T app wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    HEALTH_JSON="$("${COMPOSE_CMD[@]}" exec -T app wget -qO- http://127.0.0.1:3000/api/health)"
    echo "[deploy] Sukses! Aplikasi sehat: $HEALTH_JSON"
    exit 0
  fi
  sleep 2
done

echo "ERROR: Aplikasi tidak merespons /api/health setelah update. Cek 'docker compose logs app'." >&2
exit 1
