# Hasil Riset Reverse Engineering: Kontak & Supplier / PBF (`02-kontak-supplierd.har`)

Analisis ini disusun mengikuti metodologi **REA (Reverse Engineer Anything)**: membedakan secara tegas antara **Observasi** (fakta langsung pada payload/metadata HAR), **Derivasi** (hubungan struktural atau kalkulasi langsung dari data teramati), **Inferensi** (interpretasi desain sistem yang belum teruji penuh oleh variasi data), dan **Unknowns** (celah yang tidak dapat dibuktikan dari capture tunggal ini).

> **Catatan Metodologi & Provenance Alat:**
> - **Target Capture:** `artifacts/02-kontak-supplierd.har`
> - **Format / Producer:** `HAR 1.2` (`WebInspector` `537.36`), total `11` entri (ordinal berbasis nol `0`–`10`).
> - **SHA-256 File:** `1803465bc13c7b8d2bf0dc067b4445e598a8b4d2e151c96592aa1e965a5f51e6`
> - **Eksekusi REA CLI:** `scripts/rea.mjs` (`rea inspect-web-network-capture`) tidak dapat dijalankan langsung pada host ini karena runtime Node (`v22.20.0` / `v22.16.0`) berada di bawah batas minimum REA (`>=22.23.4`, `>=24.22.1`, atau `>=26.12.1`) serta `dist/` dan `node_modules/` belum terpasang. Inspeksi dilakukan secara offline menggunakan `python3` (`json`) tanpa request jaringan apa pun dan dengan redaksi header kredensial (`temp1`).

---

## 1. Ruang Lingkup & Inventarisasi Endpoint

Capture berasal dari sesi aplikasi web `https://qweqwr.apotekdigital.id` ke backend `https://api.apotekdigital.com` melalui protokol HTTP/3 (`h3`).

### Endpoint Target (Dalam Fokus)

| Ordinal | Method & Status | Endpoint | Ukuran (Req / Res) | Peran dalam Sesi |
| :--- | :--- | :--- | :--- | :--- |
| `[2]` | `POST 200` | `//contact/suppliers/create` | `431 B` / `59 B` | Membuat data supplier/PBF baru (`AFI Farma`) |
| `[4]` | `POST 200` | `//contact/suppliers/get-all` | `22 B` / `547 B` | Pengambilan awal seluruh supplier (`updatedAtStartAt: 0`) |
| `[8]` | `POST 200` | `//contact/suppliers/get-all` | `34 B` / `547 B` | Pengambilan inkremental supplier (`updatedAtStartAt: 1795788892398`) |

### Entri yang Diabaikan / Di Luar Fokus
- **`/auth/session/check-status`**: Ordinal `[0]` (`POST`), `[1]` (`OPTIONS`).
- **Tracker / Telemetry (`ingest.sleekplan.com`)**: Ordinal `[10]` (`POST`).
- **CORS Preflight (`OPTIONS 204`)**: Ordinal `[1]`, `[3]`, `[5]`, `[7]` (seluruhnya tanpa body request/response).
- **Endpoint Non-Kontak Tambahan**: Ordinal `[6]` dan `[9]` (`POST //master/product/current-stock`, request `{"expDateStartAt":"2026-11-27","expDateEndAt":"2027-03-31","size":10000}`, response `{"totalValue":0,"hits":[]}`) — dicatat sebagai konteks sesi namun tidak termasuk entitas Kontak/Supplier.

### Pola Transport & Header Umum (Observasi)
- **URL Double-Slash:** Endpoint menggunakan prefix `//contact/suppliers/...`.
- **Tenant Header:** `apotek-id: qweqwr`.
- **Auth Header:** `temp1: Bearer [REDACTED]`.
- **Backend Stack:** `x-powered-by: Express`, `server: Google Frontend`, `via: 1.1 google`.

---

## 2. Kontrak Request & Response Endpoint Supplier

### 2.1 `POST //contact/suppliers/create` — Ordinal `[2]`

- **Request Body (`431 B`):**
  ```json
  {
    "data": {
      "returnBeforeExpiredInMonths": 3,
      "minimalOrder": 500000,
      "creditPaymentDueInDays": 30,
      "npwp": null,
      "sipaExpiredAt": null,
      "sipaNumber": null,
      "goodPracticeCertificateExpiredAt": null,
      "goodPracticeCertificateNumber": null,
      "businessPermitExpiredAt": null,
      "businessPermitNumber": null,
      "pbfCode": null,
      "address": "kediri",
      "phone": "085555555555",
      "email": "AfiFarma@gmail.com",
      "contactApotekId": "",
      "personInChargeName": null,
      "name": "AFI Farma"
    }
  }
  ```
- **Response Body (`59 B`, `200 OK`):**
  ```json
  {
    "message": "thank you",
    "supplierId": "-P7SLyY_HO4s1ojoiXbk"
  }
  ```
  - **Observasi:** Berbeda dari `/master/product/create` yang mengembalikan `productData`, endpoint `suppliers/create` hanya mengembalikan `message` dan `supplierId` tanpa menggemakan objek data yang baru dibuat.

---

### 2.2 `POST //contact/suppliers/get-all` — Ordinal `[4]` & `[8]`

- **Request Body:**
  - Ordinal `[4]` (`22 B`):
    ```json
    {
      "updatedAtStartAt": 0
    }
    ```
  - Ordinal `[8]` (`34 B`):
    ```json
    {
      "updatedAtStartAt": 1795788892398
    }
    ```
  - **Derivasi Mekanisme Sync:** Nilai `updatedAtStartAt` pada `[8]` (`1795788892398` = `2026-11-27T14:14:52.398Z`) **sama persis** dengan field `updatedAt` milik supplier yang baru dibuat, dan respons `[8]` tetap mengembalikan data supplier tersebut (`[4]` == `[8]`). Ini membuktikan filter `updatedAtStartAt` bersifat **inklusif (`updatedAt >= updatedAtStartAt`)** dan pada endpoint supplier tidak memakai offset `-30000` seperti `/master/product/get-all-paged`.

- **Response Body (`547 B`, `200 OK` — identik pada `[4]` & `[8]`):**
  ```json
  {
    "message": "thank you",
    "data": {
      "-P7SLyY_HO4s1ojoiXbk": {
        "indexedAt": "2026-11-27T14:14:53.065010051Z",
        "_esid": "qweqwr/supplier/-P7SLyY_HO4s1ojoiXbk",
        "address": "kediri",
        "contactId": "-P7SLyY_HO4s1ojoiXbk",
        "returnBeforeExpiredInMonths": 3,
        "minimalOrder": 500000,
        "contactType": "supplier",
        "createdAt": 1795788892398,
        "creditPaymentDueInDays": 30,
        "phone": "085555555555",
        "contactApotekId": "",
        "name": "AFI Farma",
        "_esindex": "ad-prod-master-contact-default",
        "apotekId": "qweqwr",
        "email": "AfiFarma@gmail.com",
        "key": "-P7SLyY_HO4s1ojoiXbk",
        "updatedAt": 1795788892398
      }
    }
  }
  ```

---

## 3. Pemetaan Lengkap Skema JSON Entitas Kontak / Supplier

Terdapat **17 field** pada request `create` (`data.*`), **17 field** pada objek dokumen di response `get-all` (`data[id].*`), dan **26 field unik** secara keseluruhan (ditambah `supplierId` di root response `create`).

### 3.1 Identitas, Tipe Kontak & Metadata Index

| Field | Tipe JSON | `create` Req (`data`) | `create` Res | `get-all` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `supplierId` | `string` | - | Ya *(root)* | - | `"-P7SLyY_HO4s1ojoiXbk"` | ID unik hasil pembuatan supplier (format push ID 20 karakter diawali `-`). |
| `contactId` | `string` | - | - | Ya | `"-P7SLyY_HO4s1ojoiXbk"` | Identik dengan `supplierId` dan `key` pada model baca kontak. |
| `key` | `string` | - | - | Ya | `"-P7SLyY_HO4s1ojoiXbk"` | Primary key entitas; juga dipakai sebagai key dictionary pada `data`. |
| `contactType` | `string` | - | - | Ya | `"supplier"` | Penanda tipe entitas kontak yang diset oleh backend pada jalur `/contact/suppliers/...`. |
| `contactApotekId` | `string` | Ya | - | Ya | `""` | **Observasi:** String kosong dipertahankan. **Inferensi:** Referensi `apotekId` internal apabila kontak terhubung antar-tenant/cabang di ekosistem Apotek Digital. |
| `apotekId` | `string` | - | - | Ya | `"qweqwr"` | ID tenant apotek pemilik data kontak. |
| `_esid` | `string` | - | - | Ya | `"qweqwr/supplier/-P7SLyY_HO4s1ojoiXbk"` | ID dokumen Elasticsearch dengan pola `<apotekId>/<contactType>/<contactId>`. |
| `_esindex` | `string` | - | - | Ya | `"ad-prod-master-contact-default"` | Nama index Elasticsearch terpadu untuk entitas kontak. |
| `indexedAt` | `string` | - | - | Ya | `"2026-11-27T14:14:53.065010051Z"` | Timestamp ISO-8601 UTC presisi nanodetik saat dokumen diindeks. |
| `createdAt` | `integer` | - | - | Ya | `1795788892398` | Unix epoch milidetik waktu pembuatan (`2026-11-27T14:14:52.398Z`). |
| `updatedAt` | `integer` | - | - | Ya | `1795788892398` | Unix epoch milidetik waktu pembaruan terakhir. |

> **Inferensi Desain Arsitektur:** Adanya `_esindex: "ad-prod-master-contact-default"`, `_esid: "<apotekId>/<contactType>/<contactId>"`, `contactId`, dan `contactType: "supplier"` mengindikasikan seluruh entitas kontak (supplier, pelanggan/pasien, dokter, dll.) disimpan dalam satu skema/indeks kontak polimorfik yang dibedakan oleh `contactType`.

---

### 3.2 Profil Dasar & Informasi Kontak

| Field | Tipe JSON | `create` Req (`data`) | `get-all` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `name` | `string` | Ya | Ya | `"AFI Farma"` | Nama perusahaan/supplier/PBF. |
| `address` | `string` | Ya | Ya | `"kediri"` | Alamat supplier. |
| `phone` | `string` | Ya | Ya | `"085555555555"` | Nomor telepon kontak supplier. |
| `email` | `string` | Ya | Ya | `"AfiFarma@gmail.com"` | Alamat email supplier. |
| `personInChargeName` | `null` *(string \| null — inferensi)* | Ya | - *(dihapus karena `null`)* | `null` | Nama penanggung jawab / sales / PIC supplier. |

---

### 3.3 Informasi Pajak & Legalitas PBF (Pedagang Besar Farmasi)

Seluruh field legalitas dan pajak di bawah ini dikirim eksplisit sebagai `null` pada `create` (`[2]`) dan **dieliminasi** dari output `get-all` (`[4]`, `[8]`) karena bernilai `null`:

| Field | Tipe Request | `get-all` Res | Nilai Teramati | Domain & Penjelasan |
| :--- | :---: | :---: | :--- | :--- |
| `npwp` | `null` *(string \| null — inferensi)* | - | `null` | **Pajak:** Nomor Pokok Wajib Pajak supplier/PBF. |
| `pbfCode` | `null` *(string \| null — inferensi)* | - | `null` | **Identitas PBF:** Kode resmi PBF (mis. untuk pelaporan/integrasi regulasi farmasi). |
| `sipaNumber` | `null` *(string \| null — inferensi)* | - | `null` | **Legalitas Apoteker PBF:** Nomor Surat Izin Praktik Apoteker (SIPA) penanggung jawab PBF. |
| `sipaExpiredAt` | `null` *(number/string \| null — unknown)* | - | `null` | **Legalitas Apoteker PBF:** Tanggal kedaluwarsa SIPA. |
| `goodPracticeCertificateNumber` | `null` *(string \| null — inferensi)* | - | `null` | **Sertifikasi Distribusi:** Nomor sertifikat CDOB (*Cara Distribusi Obat yang Baik* / GDP). |
| `goodPracticeCertificateExpiredAt` | `null` *(number/string \| null — unknown)* | - | `null` | **Sertifikasi Distribusi:** Tanggal kedaluwarsa sertifikat CDOB. |
| `businessPermitNumber` | `null` *(string \| null — inferensi)* | - | `null` | **Izin Usaha:** Nomor izin usaha/operasional PBF. |
| `businessPermitExpiredAt` | `null` *(number/string \| null — unknown)* | - | `null` | **Izin Usaha:** Tanggal kedaluwarsa izin usaha. |

---

### 3.4 Termin Pembayaran, Minimum Order & Kebijakan Retur

| Field | Tipe JSON | `create` Req (`data`) | `get-all` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `creditPaymentDueInDays` | `number` (`int`) | Ya | Ya | `30` | **Termin Pembayaran:** Jangka waktu jatuh tempo pembayaran kredit dalam satuan hari (mis. Net 30 hari / TOP 30). |
| `minimalOrder` | `number` (`int`) | Ya | Ya | `500000` | **Minimum Pemesanan:** Batas nilai minimum pembelian/order ke supplier (kemungkinan dalam satuan IDR — *inferensi*). |
| `returnBeforeExpiredInMonths` | `number` (`int`) | Ya | Ya | `3` | **Kebijakan Retur:** Batas waktu pengajuan retur barang sebelum tanggal kedaluwarsa dalam satuan bulan (mis. maksimal 3 bulan sebelum ED). |

---

## 4. Perilaku Sanitasi & Persistensi Backend (Observasi)

1. **Penghapusan Field `null`:** Konsisten dengan `/master/product/create`, seluruh **9 field** bernilai `null` pada request `//contact/suppliers/create` (`npwp`, `pbfCode`, `personInChargeName`, `sipaNumber`, `sipaExpiredAt`, `goodPracticeCertificateNumber`, `goodPracticeCertificateExpiredAt`, `businessPermitNumber`, `businessPermitExpiredAt`) tidak muncul pada objek hasil di `//contact/suppliers/get-all`.
2. **Retensi String Kosong `""`:** Field `contactApotekId: ""` tidak dihapus dan tetap dikembalikan sebagai `""` di `get-all`.

---

## 5. Batasan Bukti & Unknowns (Untuk Riset Lanjutan)

Karena HAR ini hanya merekam pembuatan **1 supplier** (`AFI Farma`) dengan seluruh field pajak dan legalitas bernilai `null`, hal berikut masih berstatus **UNKNOWN**:

1. **Tipe & Format Nilai Non-Null untuk Field Pajak & Legalitas:**
   - Format string `npwp` (dengan tanda baca `XX.XXX.XXX.X-XXX.XXX` atau digit polos) dan `pbfCode`.
   - Format timestamp tanggal kedaluwarsa (`sipaExpiredAt`, `goodPracticeCertificateExpiredAt`, `businessPermitExpiredAt`): apakah disimpan sebagai Unix epoch ms (`integer`), string ISO-8601, atau `YYYY-MM-DD`.
2. **Nilai `contactType` Lain & Relasi `contactApotekId`:**
   - Daftar lengkap nilai `contactType` selain `"supplier"` (mis. customer/pelanggan, doctor/dokter, outlet/apotek lain) dan endpoint CRUD masing-masing.
   - Bagaimana `contactApotekId` diisi saat terhubung ke apotek lain.
3. **Pembayaran Tunai / Non-Kredit:** Nilai `creditPaymentDueInDays` ketika supplier hanya mendukung pembayaran tunai/COD (`0` atau `null`).
4. **Pagination / Filtering `get-all`:** Apakah `//contact/suppliers/get-all` mendukung `searchAfter` atau hanya mengembalikan seluruh delta dalam satu map `data` tanpa paginasi (tidak seperti `//master/product/get-all-paged`).
