#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

if [ -f "$PROJECT_ROOT/.env" ] && [ -z "${DATABASE_URL:-}" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$PROJECT_ROOT/.env"
  set +a
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL belum disetel (cek .env atau environment)." >&2
  exit 1
fi

# Hapus query parameter khusus Prisma (seperti ?schema=public) agar valid bagi pg_dump libpq
PG_URI="${DATABASE_URL%%\?*}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date +"%Y%m%d_%H%M%S")"
OUT_FILE="$BACKUP_DIR/apotek_db_${TIMESTAMP}.sql.gz"

echo "[backup] Mencadangkan database ke $OUT_FILE ..."
pg_dump "$PG_URI" --no-owner --no-acl | gzip -9 > "$OUT_FILE"

if ! gzip -t "$OUT_FILE"; then
  echo "ERROR: Arsip backup gagal verifikasi gzip!" >&2
  rm -f "$OUT_FILE"
  exit 1
fi

SIZE_HUMAN="$(du -h "$OUT_FILE" | cut -f1)"
echo "[backup] Sukses: $OUT_FILE ($SIZE_HUMAN)"

# Rotasi backup lama sesuai BACKUP_RETENTION_DAYS
if [ "$RETENTION_DAYS" -gt 0 ] 2>/dev/null; then
  find "$BACKUP_DIR" -type f -name "apotek_db_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete || true
  echo "[backup] Rotasi selesai (retensi: ${RETENTION_DAYS} hari)."
fi
