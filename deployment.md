# Panduan Belajar & Catatan Deployment DevOps (`apotek-app`)

Dokumen ini adalah buku catatan *hands-on* DevOps yang merekam setiap tahapan deployment aplikasi **Apotek Utama** (`Next.js 16 + Prisma + PostgreSQL 16`) secara bertahap—mulai dari menjalankan container Docker di Mac lokal hingga deployment produksi nyata.

---

## Peta Tahapan Deployment

- [x] **Tahap 1 — Docker Lokal di Mac** (Image, Container, Volume, Network, Port & Healthcheck)
- [x] **Tahap 2 — Environment, Secret, Inisialisasi Database & Backup/Restore**
- [x] **Tahap 3 — CI/CD Otomatis dengan GitHub Actions**
- [x] **Tahap 4 — Deployment ke Server Nyata (VPS Linux + Domain + HTTPS)**
- [ ] **Tahap 5 — Monitoring Harian, Otomatisasi Backup Cron & Uji Coba Operasional**

---

## Tahap 1 — Docker Lokal di Mac *(Selesai)*

### Konsep Dasar yang Dipelajari
1. **Image (`apotek-app-app`, `postgres:16-alpine`)**: Cetak biru *read-only* berisi OS Alpine Linux + runtime + hasil kompilasi kode. Dibangun dari `Dockerfile`.
2. **Container (`apotek-app-app-1`, `apotek-app-postgres-1`)**: Proses terisolasi yang menyala dari image. Aman dihapus atau dibangun ulang tanpa mengotori sistem macOS.
3. **Volume (`postgres_data`, `uploads_data`)**: Penyimpanan permanen di luar container agar data PostgreSQL dan unggahan foto faktur tidak hilang saat container di-restart atau diganti.
4. **Docker Compose Network**: Jaringan pribadi otomatis antara `app` dan `postgres` sehingga aplikasi cukup memanggil host `postgres:5432`, tidak peduli port host luarnya apa.

### Bedah Konfigurasi Tahap 1
- **`Dockerfile` (Multi-Stage Build 3 Tahap):**
  1. `deps`: menyalin `package.json` + `package-lock.json` lalu menjalankan `npm ci` (di-cache agar build ulang lebih cepat).
  2. `builder`: menjalankan `npx prisma generate` dan `npm run build` (`NEXT_OUTPUT_STANDALONE=true`) untuk menghasilkan bundel server produksi yang ringkas.
  3. `runner`: memakai base `node:22-alpine`, menginstal `postgresql16-client` + `wget`, menyalin hanya output standalone, berjalan sebagai user non-root `nextjs` (`UID 1001`) demi keamanan, serta memantau diri via `HEALTHCHECK` ke `http://127.0.0.1:3000/api/health`.
- **`scripts/docker-entrypoint.sh`:** Skrip pembuka container `app` yang otomatis menjalankan:
  1. `npx prisma migrate deploy` (menerapkan 10 berkas migrasi Prisma secara berurutan), lalu
  2. `exec node server.js` (menyalakan server Next.js standalone di port `3000`).
- **`docker-compose.yml`:** Mengatur urutan menyala (`depends_on: postgres: condition: service_healthy`), volume persisten, serta mapping port host.

### Catatan Masalah Nyata & Solusi Selama Tahap 1
1. **Docker Desktop Mac `"Resource Saver mode"`:**
   - **Gejala:** Saat tidak ada container menyala, Docker Desktop menidurkan VM Linux sehingga `docker.sock` belum aktif.
   - **Solusi:** Menjalankan perintah Docker (`docker info`) atau menekan tombol Play di Docker Desktop otomatis membangunkan Engine (`ServerVersion 29.10.1`, arsitektur ARM64 `aarch64`).
2. **Bentrok Port `5432` (*Port Conflict*):**
   - **Gejala:** PostgreSQL lokal Mac sudah memakai port `5432`.
   - **Solusi:** Mengubah mapping port host di `docker-compose.yml` menjadi `"127.0.0.1:${POSTGRES_PORT:-5433}:5432"`. PostgreSQL lokal Mac tetap berjalan aman di `5432`, PostgreSQL Docker di `5433` pada Mac, sedangkan komunikasi antar-container di dalam Docker tetap memakai `postgres:5432`.
3. **Error `npm ci` (`package-lock.json` Tidak Sinkron):**
   - **Gejala:** Build gagal pada Stage 1 (`RUN npm ci`) karena mismatch dependensi `picomatch@2.3.2` vs `4.0.7`.
   - **Solusi:** Menjalankan `npm install --package-lock-only` agar `package-lock.json` sinkron kembali tanpa mengacak `node_modules` lokal, lalu menjalankan ulang `docker compose up -d --build`.

### Perintah Penting Tahap 1
```bash
# Build image & nyalakan semua container di background (-d)
docker compose up -d --build

# Lihat status container & healthcheck
docker compose ps

# Lihat log real-time aplikasi (Ctrl+C untuk keluar)
docker compose logs -f app

# Uji endpoint health dari dalam container
docker compose exec -T app wget -qO- http://127.0.0.1:3000/api/health

# Hentikan container sementara (data volume tetap aman)
docker compose stop

# Hapus container & network (data volume tetap aman)
docker compose down
```

---

## Tahap 2 — Environment, Secret, Inisialisasi DB & Backup/Restore *(Selesai)*

### 2.1 Mengelola `.env` & Rahasia (*Secrets*)
1. **Aturan Emas DevOps tentang `.env`:**
   - File `.env` berisi kredensial sensitif (`POSTGRES_PASSWORD`, `DATABASE_URL`) dan **wajib masuk `.gitignore`** (`.env*`) agar tidak pernah bocor ke Git/GitHub.
   - Hanya file template contoh `.env.example` (tanpa password asli) yang boleh masuk repositori Git.
   - Jangan pernah memakai password bawaan contoh (`apotek_secret_ganti`) saat uji coba nyata atau produksi.
2. **Jebakan Klasik Volume PostgreSQL + Password Baru:**
   - Image `postgres:16-alpine` **hanya membaca** `POSTGRES_USER`, `POSTGRES_PASSWORD`, dan `POSTGRES_DB` saat folder data/volume `postgres_data` masih kosong pada start pertama.
   - Karena `.env` dilengkapi setelah start pertama saat volume masih kosong, volume direset sekali (`docker compose down -v && docker compose up -d`). **Peringatan produksi:** jangan pernah memakai `-v` di server yang sudah berisi data pelanggan/transaksi nyata!
3. **Konfigurasi `.env` Docker Lokal yang Diterapkan:**
   - `POSTGRES_USER="apotek"`
   - `POSTGRES_PASSWORD="<32-karakter-acak-aman>"` *(disimpan khusus di `.env` lokal)*
   - `POSTGRES_DB="apotek_db"`
   - `POSTGRES_PORT="5433"`
   - `BACKUP_RETENTION_DAYS="14"`
   - `.env.example` ikut ditambahkan baris `POSTGRES_PORT="5433"`.

---

### 2.2 Inisialisasi Multi-Tenant & Akun Awal (Mode Produksi Bersih)

Database Docker diinisialisasi **tanpa data dummy** dalam model SaaS multi-tenant terisolasi (`apotekId`):

| Kode Tenant | Nama Apotek | Paket & Status | Batas Waktu | Kuota User | Akun Pemilik Awal | Peran & Akses |
|---|---|---|---|---|---|---|
| `APT-DEV` | Apotek Internal (Admin) | `FREE_INTERNAL` · `ACTIVE` | Tanpa batas (`null`) | 10 | `admin@apotek.local` | `OWNER` + `isPlatformAdmin: true` (akses semua fitur + Panel SaaS `/admin/tenants`) |
| `APT-001` | Sumber Agung Apotek | `PRO` · `ACTIVE` | Tanpa batas (`null`) | 50 | `sumberagungapotek@gmail.com` | `OWNER` (akses penuh operasional Sumber Agung Apotek) |

**Yang otomatis terisi untuk setiap tenant:** `Gudang Utama` (`WH-UTAMA`), 7 satuan (`Strip`, `Box`, `Botol`, `Tube`, `Pcs`, `Tablet`, `Kapsul`), pajak (`PPN 11%`, `Tanpa Pajak 0%`), 4 kategori produk awal, 3 akun kas (`Kas Tunai Utama`, `Bank Operasional`, `Dompet QRIS / EDC`), dan 5 konfigurasi kanal bayar (`Tunai`, `QRIS` 0.70%, `Transfer Bank`, `EDC` 0.15%, `Kredit`).

#### Apakah Nama Apotek, Email, Password & Paket Masih Bisa Diubah Nanti?
1. **Nama Apotek, Alamat, SIA, SIPA, & Logo/Profil:** Bisa diubah kapan saja lewat menu **Pengaturan → Profil & Legalitas** (`/pengaturan/profil`).
2. **Password:** Bisa diubah kapan saja lewat tombol **Password** di kanan atas header (`/akun/keamanan`) atau oleh Owner di **Pengaturan → Pengguna & Role** (`/pengaturan/pengguna`).
3. **Paket (`FREE_INTERNAL` / `STARTER` / `PRO`), Status (`ACTIVE`/`TRIAL`), & Masa Aktif:** Bisa diubah kapan saja oleh akun Platform Admin melalui **Platform SaaS → Panel SaaS (Tenant)** (`/admin/tenants`).
4. **Email Login Owner:** Form **Pengaturan → Pengguna & Role** saat ini mengedit `fullName`, `role`, `isActive`, dan `newPassword` (belum ada edit alamat email di tempat). Untuk mengganti email nanti, cukup buat user baru dengan email khusus apotek ber-role **OWNER**, lalu **nonaktifkan** akun email sementara tersebut — riwayat audit tetap utuh.

---

### 2.3 Backup & Restore Database (Disaster Recovery Drill)

Prinsip DevOps penting: **backup yang tidak pernah dites restore-nya tidak boleh dianggap aman.**

1. **Cara Kerja `scripts/backup-db.sh`:**
   - Menjalankan `pg_dump` (tanpa owner/ACL agar mudah dipindahkan antar server) lalu memampatkannya ke `backups/apotek_db_<YYYYMMDD_HHMMSS>.sql.gz`.
   - Memvalidasi integritas arsip dengan `gzip -t` dan menghapus otomatis backup yang lebih tua dari `BACKUP_RETENTION_DAYS` (`14` hari).
2. **Uji Nyata yang Sudah Dijalankan (Tahap 2):**
   - Menjalankan `./scripts/backup-db.sh` mengarah ke DB Docker (`127.0.0.1:5433`) → menghasilkan `backups/apotek_db_20261204_231136.sql.gz` (`20K`).
   - Melakukan **simulasi restore ke database uji terisolasi** (`apotek_restore_test`) menggunakan `./scripts/restore-db.sh <file> --confirm` tanpa mengganggu `apotek_db`.
   - Verifikasi query di `apotek_restore_test` mengembalikan kedua tenant (`APT-001` & `APT-DEV`) secara utuh, lalu database uji dihapus kembali.
3. **Catatan Penting Restore:**
   - Karena `backup-db.sh` menghasilkan dump bersih tanpa `DROP TABLE`, `./scripts/restore-db.sh` ditujukan untuk database baru/kosong (mis. setelah membuat ulang DB baru atau pemulihan total), agar tidak gagal dengan error `relation already exists`.

#### Perintah Backup & Restore Harian (DB Docker Lokal port `5433`)
```bash
# Backup database Docker ke folder ./backups/
DATABASE_URL="postgresql://apotek:<PASSWORD_ENV>@127.0.0.1:5433/apotek_db?schema=public" ./scripts/backup-db.sh

# Contoh backup langsung dari dalam container postgres (tanpa perlu psql/pg_dump di host)
docker compose exec -T postgres pg_dump -U apotek -d apotek_db --no-owner --no-acl | gzip -9 > backups/manual_backup.sql.gz

# Restore ke database kosong/baru (wajib sertakan --confirm)
DATABASE_URL="postgresql://apotek:<PASSWORD_ENV>@127.0.0.1:5433/apotek_db_baru?schema=public" ./scripts/restore-db.sh backups/apotek_db_YYYYMMDD_HHMMSS.sql.gz --confirm
```

---

## Tahap 3 — CI/CD Otomatis dengan GitHub Actions *(Selesai)*

### Konsep Dasar CI vs CD
1. **CI (*Continuous Integration*):** Robot pemeriksa otomatis yang berjalan di server GitHub setiap kali kode di-`push` atau dibuat *Pull Request*. Tugasnya memastikan kode baru **tidak merusak test, tipe TypeScript, aturan kode, maupun proses build**.
2. **CD (*Continuous Deployment / Delivery*):** Tahap lanjutan setelah CI hijau (lulus), yaitu mengirimkan versi baru tersebut ke server produksi dengan aman (*akan kita praktikkan bersama server VPS pada Tahap 4*).

### Bedah Pipeline CI di `.github/workflows/ci.yml`
Saat kode di-push ke `github.com/nramd/apotek-app`, GitHub Actions menyalakan mesin Ubuntu bersih (`runs-on: ubuntu-latest`) dan menjalankan langkah berurutan:
1. **`on.push` / `on.pull_request`**: Dipicu otomatis pada `push` ke branch `main`, `master`, dan `dev`, serta `pull_request` menuju `main` / `master`.
2. **`actions/checkout@v4` & `actions/setup-node@v4`**: Mengambil kode repo dan memasang Node.js 22 dengan `cache: npm` supaya unduhan modul berikutnya jauh lebih cepat.
3. **`npm ci`**: Menginstal dependensi secara ketat sesuai `package-lock.json` (berkat penyinkronan lockfile di Tahap 1, step ini kini dijamin cocok).
4. **`npx prisma generate && npx next typegen`**: Membangkitkan tipe database Prisma dan tipe rute Next.js App Router (`PageProps`). *(Memakai `DATABASE_URL` placeholder lokal karena kedua perintah ini hanya membaca skema & route, tidak membutuhkan database menyala).*
5. **`npm run test`**: Menjalankan `21` berkas / `71` unit test Vitest (kalkulasi `Decimal`, harga bertingkat, validasi Zod, semantik FEFO/SIPNAP, RBAC).
6. **`npm run typecheck` (`tsc --noEmit`)**: Memastikan `0` kesalahan tipe TypeScript.
7. **`npm run lint` (`eslint`)**: Memastikan kualitas kode dan aturan Next.js terpenuhi.
8. **`NEXT_OUTPUT_STANDALONE="true" npm run build`**: Menjalankan kompilasi produksi Next.js persis dengan mode `standalone` yang dipakai `Dockerfile`.

### Penyempurnaan & Simulasi Lokal Tahap 3
1. **Pembaruan `.github/workflows/ci.yml`:**
   - Menambahkan branch `dev` pada `push.branches` agar eksperimen di branch `dev` ikut diverifikasi otomatis oleh GitHub Actions.
   - Menambahkan `NEXT_OUTPUT_STANDALONE: "true"` pada langkah *Production Build* agar hasil build di CI 100% identik dengan build produksi Docker.
2. **Hasil Simulasi Lokal (Seluruh Urutan CI Dijalankan di Mac):**
   - `npm ci --dry-run` → Sinkron (`0` error)
   - `npx prisma generate && npx next typegen` → Lulus
   - `npm run test` → **21/21 file (71/71 test) lulus**
   - `npm run typecheck` → **`0` error**
   - `npm run lint` → **`0` error**
   - `NEXT_OUTPUT_STANDALONE=true npm run build` → **Sukses (`exit 0`)**

### Alur Kerja Sehari-hari Developer + CI
```text
Edit kode di branch `dev` ─▶ git push origin dev ─▶ GitHub Actions CI cek otomatis
                                                              │
       ┌──── Jika Merah (Gagal): perbaiki dulu di laptop ─────┘
       ▼
    Jika Hijau (Lulus) ─▶ Merge/PR `dev` ke `main` ─▶ Siap deploy ke server (Tahap 4)
```

### Perintah Git untuk Memicu GitHub Actions di Repo Anda
*(Jalankan di terminal Mac saat Anda siap mengirim perubahan DevOps Tahap 1–3 ke GitHub; file `.env` dan folder `backups/` otomatis diabaikan oleh `.gitignore`)*:
```bash
git status
git add .github/workflows/ci.yml docker-compose.yml package-lock.json deployment.md
git commit -m "chore(devops): sync lockfile, compose host port 5433, ci standalone check, and deployment guide"
git push origin main
```
*(Setelah di-push, buka tab **Actions** di repository GitHub Anda untuk melihat robot CI menjalankan semua pengecekan secara otomatis dan menghasilkan centang hijau ✅).*

---

## Tahap 4 — Deployment ke Server Nyata (VPS Linux + Domain + HTTPS) *(Selesai — Siap Rollout)*

### Arsitektur Produksi di VPS
Di komputer Mac lokal, kita membuka port `3000` dan `5433`. Di **server VPS publik**, membuka port aplikasi (`3000`) dan database (`5432`) langsung ke internet berbahaya dan tidak memakai enkripsi SSL. Oleh karena itu arsitektur produksi menggunakan **Reverse Proxy HTTPS (Caddy)**:

```text
Browser Kasir / Apoteker (https://erp.apotekanda.id)
   │  Port 443 (HTTPS + Sertifikat SSL Let's Encrypt otomatis)
   ▼
[ Container: caddy ]  (terhubung jaringan internal Docker)
   │  reverse_proxy app:3000 + teruskan header X-Forwarded-Proto: https
   ▼
[ Container: app ]    (Next.js 16 standalone, port 3000 tertutup dari publik)
   │  postgresql://...@postgres:5432/apotek_db
   ▼
[ Container: postgres ] (PostgreSQL 16 + Volume permanen, port 5432 tertutup dari publik)
```

### Mengapa HTTPS Wajib untuk Aplikasi Apotek Ini?
1. **Keamanan Cookie Sesi (`src/app/api/auth/login/route.ts`):** Aplikasi mendeteksi `x-forwarded-proto`; saat melewati HTTPS dari Caddy, cookie `apotek_session` otomatis aktif dengan atribut `HttpOnly; SameSite=Lax; Secure` sehingga token tidak bisa disadap di jaringan Wi-Fi apotek.
2. **Printer Thermal Iware C58XS (Web Serial / Web Bluetooth):** Browser modern (Chrome/Edge) memblokir API **Web Serial** dan **Web Bluetooth (`Permissions-Policy: bluetooth=(self), serial=(self)`)** pada domain HTTP biasa — wajib memakai **`https://`** (selain `localhost`).

### File Konfigurasi Produksi yang Sudah Disiapkan & Divalidasi
- **`deploy/Caddyfile`**: Reverse proxy Caddy minimal dengan kompresi `zstd gzip`, batas unggahan foto faktur `15MB`, header `Strict-Transport-Security`, dan SSL otomatis Let's Encrypt. *(Sudah divalidasi dengan `caddy:2-alpine` → `Valid configuration`).*
- **`docker-compose.prod.yml`**: File *override* Compose khusus server publik:
  - Menghapus ekspos port `5432` dan `3000` ke luar (`ports: !reset []`).
  - Menambahkan service `caddy` pada port `80`, `443`, dan `443/udp` dengan volume permanen `caddy_data` (sertifikat SSL tidak hilang saat restart).
- **`scripts/deploy-update.sh`**: Skrip update aplikasi 1-perintah di VPS (otomatis backup database dulu sebelum update → `git pull --ff-only` → `docker compose up -d --build` → cek `/api/health`).

### Panduan Langkah demi Langkah Saat Deploy ke VPS (Ubuntu 24.04 LTS)
*(Spesifikasi VPS minimal yang nyaman untuk 1–10 cabang: 2 vCPU, 2–4 GB RAM, 40 GB SSD).*

1. **Arahkan Domain ke IP VPS (DNS):**
   - Di penyedia domain Anda (Cloudflare / Niagahoster / Domainesia / Namecheap), buat **A Record**:
     - Name: `erp` (untuk `erp.apotekanda.id`) → Value: `<IP_PUBLIK_VPS>` *(jika pakai Cloudflare, matikan dulu awan oranye / pakai mode DNS-only saat verifikasi sertifikat awal atau gunakan Full Strict setelah SSL aktif)*.

2. **Amankan Firewall VPS (`ufw`) & Instal Docker Engine:**
   ```bash
   sudo apt update && sudo apt upgrade -y
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw allow 443/udp
   sudo ufw --force enable

   # Instal Docker resmi (sudah termasuk docker compose v2+)
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker "$USER"
   newgrp docker
   ```

3. **Clone Repo & Buat `.env` Produksi:**
   ```bash
   sudo mkdir -p /opt/apotek-app && sudo chown "$USER:$USER" /opt/apotek-app
   git clone https://github.com/nramd/apotek-app.git /opt/apotek-app
   cd /opt/apotek-app
   cp .env.example .env
   openssl rand -hex 24   # salin hasilnya sebagai POSTGRES_PASSWORD di .env
   nano .env
   ```
   Pastikan di `.env` VPS terisi:
   - `POSTGRES_USER="apotek"`
   - `POSTGRES_PASSWORD="<hasil-openssl-rand-hex-24>"`
   - `POSTGRES_DB="apotek_db"`
   - `APP_DOMAIN="erp.apotekanda.id"`
   - `USE_PROD_CADDY="true"`
   - `DEPLOY_BRANCH="main"`

4. **Jalankan Produksi (App + DB + Caddy HTTPS):**
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
   ```
   Tunggu ±30 detik, Caddy otomatis mengambil sertifikat SSL Let's Encrypt, lalu buka **`https://erp.apotekanda.id`**.

5. **Isi Database Awal di VPS (Pilih Salah Satu):**
   - **Paling cepat (memindahkan data yang sudah disiapkan di Mac):** upload file backup `.sql.gz` dari Tahap 2 ke VPS lalu restore ke DB VPS yang masih kosong (`./scripts/restore-db.sh <file.sql.gz> --confirm`).
   - **Atau buat akun bersih baru di VPS:** jalankan `bootstrap-prod.ts` seperti pada Tahap 2.2.

6. **Cara Update Aplikasi di VPS di Masa Depan (Tanpa Hilang Data):**
   Cukup jalankan 1 perintah:
   ```bash
   ./scripts/deploy-update.sh
   ```
   Skrip ini otomatis mencadangkan DB ke `backups/apotek_db_predeploy_*.sql.gz` terlebih dahulu sebelum menarik kode baru dan me-rebuild container!

---

## Tahap 4B — Setup Domain `.my.id` + Cloudflare Tunnel (`Farmatix`)

Skema ini membuat **Farmatix** bisa diakses dari mana saja lewat **`https://farmatix.my.id`** (atau `https://app.farmatix.my.id`) **tanpa menyewa VPS**, dengan HTTPS otomatis dan tanpa membuka port router.

### File yang Disiapkan
- **`docker-compose.tunnel.yml`**: Menjalankan container `cloudflare/cloudflared:latest` di jaringan internal Docker dan meneruskan trafik terenkripsi langsung ke `http://app:3000`.
- **Branding Farmatix**: Judul aplikasi (`src/app/layout.tsx`) dan layar login (`src/app/login/page.tsx`) memakai nama platform **Farmatix**, sementara nama apotek aktif per-tenant (seperti **Sumber Agung Apotek**) tetap tampil di sidebar dan struk.

### Langkah Membeli `.my.id` & Menghubungkan Cloudflare Tunnel
1. **Beli Domain `.my.id` di Registrar Indonesia (PANDI Partner):**
   - Contoh registrar: **Domainesia**, **Rumahweb**, **Biznet Gio**, **IDCloudHost**, atau **Niagahoster**.
   - Cari ketersediaan nama (misal: `farmatix.my.id`).
   - Lengkapi verifikasi identitas `.my.id` (umumnya cukup unggah foto KTP WNI di dashboard registrar) lalu selesaikan pembayaran hingga status domain **Active**.
2. **Buat Akun Cloudflare (Paket Free `$0`) & Pindahkan Nameserver:**
   - Daftar/login ke `dash.cloudflare.com` → klik **Add a domain / Onboard a domain** → masukkan domain Anda (misal `farmatix.my.id`) → pilih paket **Free ($0)**.
   - Cloudflare akan memberikan **2 alamat Nameserver** (contoh: `ada.ns.cloudflare.com`, `bob.ns.cloudflare.com`).
   - Buka dashboard registrar tempat Anda membeli `.my.id` → masuk menu **Nameservers / DNS** → ganti dari nameserver bawaan registrar ke 2 nameserver Cloudflare tersebut.
   - Tunggu propagasi (biasanya 5–30 menit, maksimal beberapa jam) sampai status di Cloudflare menjadi **Active**.
3. **Buat Cloudflare Tunnel & Ambil Token:**
   - Di sidebar Cloudflare, buka **Zero Trust** *(jika baru pertama kali, pilih nama team bebas dan paket **Free $0** — tidak perlu memilih paket berbayar)*.
   - Masuk menu **Networks → Tunnels → Create a tunnel** → pilih tipe **Cloudflared** → beri nama tunnel (misal `farmatix-mac`).
   - Pada langkah **Install and run a connector**, salin hanya bagian **token panjangnya** (teks acak setelah `--token ...`, diawali `eyJ...`).
4. **Sambungkan Subdomain/Domain ke Container `app:3000`:**
   - Di tab **Public Hostname** tunnel tersebut, klik **Add a public hostname**:
     - **Subdomain:** `app` *(untuk `app.farmatix.my.id`, atau kosongkan jika ingin langsung `farmatix.my.id`)*
     - **Domain:** pilih `farmatix.my.id`
     - **Type:** `HTTP`
     - **URL:** `app:3000` *(penting: tulis `app:3000`, BUKAN `localhost:3000`, karena `cloudflared` berjalan di dalam jaringan internal Docker bersama container `app`)*
   - Simpan (*Save hostname*).
5. **Tempel Token ke `.env` & Jalankan Container Tunnel:**
   - Buka file `.env` di Mac, tambahkan:
     ```env
     USE_CLOUDFLARE_TUNNEL="true"
     CLOUDFLARE_TUNNEL_TOKEN="eyJ...token_panjang_anda..."
     ```
   - Jalankan perintah ini di terminal proyek:
     ```bash
     docker compose -f docker-compose.yml -f docker-compose.tunnel.yml up -d
     docker compose -f docker-compose.yml -f docker-compose.tunnel.yml logs -f cloudflared
     ```
   - Jika log menampilkan `Registered tunnel connection`, buka **`https://app.farmatix.my.id`** dari HP atau laptop kakak Anda!

### Uji Coba Cepat Sebelum Domain Selesai Dibeli (*Quick Tunnel* Gratis Tanpa Domain)
Ingin melihat aplikasi online di `https://` hari ini juga sambil menunggu pembelian/aktivasi `.my.id`? Jalankan 1 perintah ini:
```bash
docker run --rm --network apotek-app_default cloudflare/cloudflared:latest tunnel --no-autoupdate --url http://app:3000
```
Cloudflare akan mencetak URL acak `https://xxxx.trycloudflare.com` yang langsung aktif (berhenti saat Anda menekan `Ctrl+C`).

### Status Aktif Terverifikasi (`app.farmatix.my.id`)
- **Tunnel Name:** `farmatix-mac` (`apotek-app-cloudflared-1` aktif dengan 4 koneksi QUIC ke node Cloudflare Singapura).
- **Ingress Route Aktif:** `https://app.farmatix.my.id` → `http://app:3000` (status `app` & `postgres`: **healthy**).





