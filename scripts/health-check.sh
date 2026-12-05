#!/usr/bin/env bash
set -euo pipefail

# Skrip pemeriksaan kesehatan harian Farmatix:
# 1. Docker daemon aktif
# 2. Status container compose
# 3. Respons HTTP /api/health & koneksi database
# 4. Kesegaran file backup terbaru
# 5. Kapasitas disk
# Gunakan `--logs` untuk menampilkan 30 baris log terakhir per layanan.

SHOW_LOGS="false"
for arg in "$@"; do
  case "$arg" in
    --logs)
      SHOW_LOGS="true"
      ;;
    *)
      echo "Pemakaian: $0 [--logs]" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

COMPOSE_CMD=(docker compose -f docker-compose.yml)
if [ "${USE_PROD_CADDY:-false}" = "true" ]; then
  COMPOSE_CMD+=(-f docker-compose.prod.yml)
fi
if [ "${USE_CLOUDFLARE_TUNNEL:-false}" = "true" ]; then
  COMPOSE_CMD+=(-f docker-compose.tunnel.yml)
fi

echo "=== 1. Cek Docker Daemon ==="
if ! docker info >/dev/null 2>&1; then
  echo "[health] ERROR: Docker Desktop / Docker daemon belum menyala. Jalankan Docker terlebih dahulu." >&2
  exit 1
fi
echo "[health] Docker daemon aktif."

echo ""
echo "=== 2. Status Container ==="
"${COMPOSE_CMD[@]}" ps

echo ""
echo "=== 3. Cek Endpoint /api/health ==="
if ! HEALTH_JSON="$("${COMPOSE_CMD[@]}" exec -T app wget -qO- http://127.0.0.1:3000/api/health 2>/dev/null)"; then
  echo "[health] ERROR: Tidak bisa mengakses /api/health di container app." >&2
  echo "Saran cek log: docker compose logs --tail=50 app postgres" >&2
  exit 1
fi

echo "[health] Respons: $HEALTH_JSON"
if ! printf '%s' "$HEALTH_JSON" | grep -q '"status":"ok"' || ! printf '%s' "$HEALTH_JSON" | grep -q '"db":"connected"'; then
  echo "[health] ERROR: Status aplikasi atau database tidak sehat!" >&2
  echo "Saran cek log: docker compose logs --tail=50 app postgres" >&2
  exit 1
fi

echo ""
echo "=== 4. Cek Backup Terbaru ==="
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"
LATEST_BACKUP="$(ls -1t "$BACKUP_DIR"/apotek_db_*.sql.gz 2>/dev/null | head -n 1 || true)"
if [ -z "$LATEST_BACKUP" ]; then
  echo "[health] WARNING: Belum ada file backup di $BACKUP_DIR. Jalankan ./scripts/backup-docker.sh segera!"
else
  LATEST_SIZE="$(du -h "$LATEST_BACKUP" | cut -f1)"
  echo "[health] Backup terbaru: $LATEST_BACKUP ($LATEST_SIZE)"
  STALE_MATCH="$(find "$LATEST_BACKUP" -mtime +2 2>/dev/null || true)"
  if [ -n "$STALE_MATCH" ]; then
    echo "[health] WARNING: Backup terbaru berumur lebih dari 48 jam! Periksa jadwal backup otomatis."
  else
    echo "[health] Umur backup aman (< 48 jam)."
  fi
fi

echo ""
echo "=== 5. Kapasitas Disk ==="
df -h "$PROJECT_ROOT"

if [ "$SHOW_LOGS" = "true" ]; then
  echo ""
  echo "=== 6. Log Terakhir (30 Baris per Layanan) ==="
  echo "--- app ---"
  "${COMPOSE_CMD[@]}" logs --tail=30 app || true
  echo "--- postgres ---"
  "${COMPOSE_CMD[@]}" logs --tail=30 postgres || true
  if [ "${USE_CLOUDFLARE_TUNNEL:-false}" = "true" ]; then
    echo "--- cloudflared ---"
    "${COMPOSE_CMD[@]}" logs --tail=30 cloudflared || true
  fi
fi
