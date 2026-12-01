# Panduan Deployment & Operasional DevOps (`apotek-app`)

Dokumen ini merangkum konfigurasi produksi untuk menjalankan ERP Apotek (`Next.js 16 + PostgreSQL + Prisma`) secara andal menggunakan Docker, pencadangan otomatis, CI/CD, dan HTTPS.

---

## 1. Menjalankan Produksi dengan Docker Compose

1. Salin file contoh konfigurasi:
   ```bash
   cp .env.example .env
   ```
   Ubah nilai `POSTGRES_PASSWORD` pada `.env` menjadi kata sandi acak yang kuat.

2. Build dan jalankan seluruh layanan (`postgres` + `app`):
   ```bash
   docker compose up -d --build
   ```
   Container `app` secara otomatis menjalankan `scripts/docker-entrypoint.sh` (`npx prisma migrate deploy && exec node server.js`).

3. Mengisi data awal (hanya sekali pada database baru):
   - **Untuk instalasi produksi apotek nyata (bersih tanpa data dummy):**
     ```bash
     docker compose exec \
       -e BOOTSTRAP_OWNER_EMAIL="owner@apotekanda.id" \
       -e BOOTSTRAP_OWNER_PASSWORD="PasswordKuatMinimal8Karakter!" \
       -e BOOTSTRAP_APOTEK_NAME="Apotek Anda" \
       app npx tsx scripts/bootstrap-prod.ts
     ```
   - **Untuk lingkungan uji/demo lokal (dengan data contoh obat & transaksi):**
     ```bash
     docker compose exec app npx tsx prisma/seed.ts
     ```
     *Catatan: setelah login uji sebagai `admin@apotek.local`, segera ganti password default `Apotek123!` melalui menu **Pengaturan -> Pengguna & Role**.*

4. Memeriksa status kesehatan aplikasi:
   ```bash
   curl -fsS http://127.0.0.1:3000/api/health
   ```
   Respons normal mengembalikan HTTP `200` dengan `{"status":"ok","db":"connected",...}`.

---

## 2. Backup & Restore Database PostgreSQL

- **Backup Manual / Cron Harian (Lokal / Host VPS):**
  ```bash
  ./scripts/backup-db.sh
  ```
  File terkompresi disimpan di `backups/apotek_db_<YYYYMMDD_HHMMSS>.sql.gz` dengan pembersihan otomatis sesuai `BACKUP_RETENTION_DAYS` (default `14` hari).

- **Backup dari Container Docker:**
  ```bash
  docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-acl | gzip -9 > backups/apotek_db_$(date +%Y%m%d_%H%M%S).sql.gz
  ```

- **Contoh Crontab Harian (02:00 WIB):**
  ```cron
  0 2 * * * cd /opt/apotek-app && ./scripts/backup-db.sh >> /var/log/apotek-backup.log 2>&1
  ```

- **Restore dari Arsip Backup:**
  ```bash
  ./scripts/restore-db.sh backups/apotek_db_20261201_020000.sql.gz --confirm
  ```

---

## 3. Reverse Proxy HTTPS (Caddy / Nginx)

Untuk produksi di VPS/domain (wajib HTTPS agar Web Serial / Web Bluetooth untuk **Iware C58XS** dan cookie `Secure` aktif):

Contoh minimal **Caddyfile**:
```caddy
erp.apotekanda.id {
  reverse_proxy 127.0.0.1:3000
}
```
Cookie sesi `apotek_session` membaca header `x-forwarded-proto` secara otomatis (`HttpOnly; SameSite=Lax; Secure` saat HTTPS).

---

## 4. Pipeline CI (GitHub Actions)

Workflow [.github/workflows/ci.yml](../.github/workflows/ci.yml) berjalan otomatis pada setiap `push` dan `pull_request` ke branch `main`/`master` untuk menjalankan:
1. `npx prisma generate` & `npx next typegen`
2. `npm run test` (Vitest)
3. `npm run typecheck` (`tsc --noEmit`)
4. `npm run lint` (`eslint`)
5. `npm run build` (`next build`)

---

## 5. Checklist Pra-Produksi Apotek

- [ ] Password 3 akun bawaan (`admin@apotek.local`, `apoteker@apotek.local`, `kasir@apotek.local`) sudah diganti.
- [ ] Profil Apotek, SIA, SIPA Apoteker Penanggung Jawab, dan PPN sudah dilengkapi di `/pengaturan/profil` & `/pengaturan/konfigurasi`.
- [ ] Saldo awal Akun Kas Tunai & QRIS sudah disesuaikan di `/keuangan/akun-kas` dan `/pengaturan/metode-pembayaran`.
- [ ] Cron backup harian berjalan dan file `.sql.gz` rutin disinkronkan ke penyimpanan eksternal / cloud object storage.
- [ ] Pantau aktivitas sensitif (*void*, penyesuaian stok, pemusnahan ED, update harga massal) berkala melalui `/pengaturan/audit-log`.
