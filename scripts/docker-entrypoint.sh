#!/bin/sh
set -eu

echo "[entrypoint] Menjalankan migrasi Prisma..."
npx prisma migrate deploy

echo "[entrypoint] Menyalakan server Next.js standalone..."
exec node server.js
