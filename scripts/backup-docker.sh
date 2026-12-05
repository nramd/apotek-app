#!/usr/bin/env bash
set -euo pipefail

# Skrip backup database PostgreSQL langsung melalui container Docker `postgres`.
# Tidak membutuhkan pg_dump terinstal di laptop/server host.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

if ! docker info >/dev/null 2>&1; then
  echo "[backup] ERROR: Docker daemon / Docker Desktop belum berjalan. Jalankan Docker terlebih dahulu." >&2
  exit 1
fi

COMPOSE_CMD=(docker compose -f docker-compose.yml)
if [ "${USE_PROD_CADDY:-false}" = "true" ]; then
  COMPOSE_CMD+=(-f docker-compose.prod.yml)
fi
if [ "${USE_CLOUDFLARE_TUNNEL:-false}" = "true" ]; then
  COMPOSE_CMD+=(-f docker-compose.tunnel.yml)
fi

BACKUP_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
OFFSITE_DIR="${OFFSITE_BACKUP_DIR:-}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date +"%Y%m%d_%H%M%S")"
FILENAME="apotek_db_${TIMESTAMP}.sql.gz"
OUT_FILE="$BACKUP_DIR/$FILENAME"

echo "[backup] Mencadangkan database dari container postgres ke $OUT_FILE ..."
"${COMPOSE_CMD[@]}" exec -T postgres sh -c 'set -e; pg_dump -U "${POSTGRES_USER:-apotek}" -d "${POSTGRES_DB:-apotek_db}" --no-owner --no-acl | gzip -9 > "/backups/$1" && gzip -t "/backups/$1"' _ "$FILENAME"

SIZE_HUMAN="$(du -h "$OUT_FILE" | cut -f1)"
echo "[backup] Sukses: $OUT_FILE ($SIZE_HUMAN)"

if [ -n "$OFFSITE_DIR" ]; then
  if [ -d "$OFFSITE_DIR" ]; then
    cp "$OUT_FILE" "$OFFSITE_DIR/$FILENAME"
    echo "[backup] Salinan offsite tersimpan di $OFFSITE_DIR/$FILENAME"
  else
    echo "[backup] PERINGATAN: OFFSITE_BACKUP_DIR ('$OFFSITE_DIR') tidak ditemukan; salinan offsite dilewati." >&2
  fi
fi

if [ "$RETENTION_DAYS" -gt 0 ] 2>/dev/null; then
  find "$BACKUP_DIR" -type f -name "apotek_db_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete || true
  echo "[backup] Rotasi selesai (retensi: ${RETENTION_DAYS} hari)."
fi
