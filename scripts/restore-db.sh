#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if [ $# -lt 2 ] || [ "$2" != "--confirm" ]; then
  echo "Pemakaian: $0 <path-file-backup.sql|.sql.gz> --confirm" >&2
  echo "PERINGATAN: Restore akan menimpa/mengisi ulang tabel di DATABASE_URL aktif." >&2
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: File backup '$BACKUP_FILE' tidak ditemukan." >&2
  exit 1
fi

if [ -f "$PROJECT_ROOT/.env" ] && [ -z "${DATABASE_URL:-}" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$PROJECT_ROOT/.env"
  set +a
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL belum disetel." >&2
  exit 1
fi

PG_URI="${DATABASE_URL%%\?*}"

echo "[restore] Merestore database dari $BACKUP_FILE ..."
if [[ "$BACKUP_FILE" == *.gz ]]; then
  gunzip -c "$BACKUP_FILE" | psql "$PG_URI" --set ON_ERROR_STOP=1
else
  psql "$PG_URI" --set ON_ERROR_STOP=1 < "$BACKUP_FILE"
fi

echo "[restore] Restore database selesai."
