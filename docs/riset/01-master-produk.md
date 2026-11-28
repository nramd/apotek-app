# Hasil Riset Reverse Engineering: Master Produk & Kategori (`01-master-produk.har`)

Analisis ini disusun mengikuti metodologi **REA (Reverse Engineer Anything)**: membedakan secara tegas antara **Observasi** (fakta langsung pada payload/metadata HAR), **Derivasi** (hubungan struktural atau kalkulasi langsung dari data teramati), **Inferensi** (interpretasi desain sistem yang belum teruji penuh oleh variasi data), dan **Unknowns** (celah yang tidak dapat dibuktikan dari capture tunggal ini).

> **Catatan Metodologi & Provenance Alat:**
> - **Target Capture:** `artifacts/01-master-produk.har`
> - **Format / Producer:** `HAR 1.2` (`WebInspector` `537.36`), total `26` entri (ordinal berbasis nol `0`–`25`).
> - **SHA-256 File:** `62c97114f4e0f0d38469d7123e99cda498ac2a030f84b5510e131cd7622ed927`
> - **Eksekusi REA CLI:** `scripts/rea.mjs` (`rea inspect-web-network-capture`) tidak dapat dijalankan langsung pada host ini karena runtime Node yang tersedia (`v22.20.0` / `v22.16.0`) berada di bawah batas minimum REA (`>=22.23.4`, `>=24.22.1`, atau `>=26.12.1`) serta artefak build `dist/` dan `node_modules/` tidak terpasang. Sesuai panduan pemulihan REA (`references/connection-and-recovery.md`), inspeksi dilakukan secara offline langsung terhadap struktur JSON HAR menggunakan `python3` (`json`) tanpa melakukan request jaringan apa pun dan dengan melakukan redaksi terhadap kredensial transport (`temp1`).

---

## 1. Ruang Lingkup & Inventarisasi Endpoint

Capture berasal dari aplikasi web `https://qweqwr.apotekdigital.id` yang berkomunikasi dengan API backend `https://api.apotekdigital.com` melalui HTTP/3 (`h3`).

### Endpoint Target (Dalam Fokus)

| Ordinal | Method & Status | Endpoint | Peran dalam Sesi |
| :--- | :--- | :--- | :--- |
| `[2]` | `POST 200` | `//master/category/create` | Membuat kategori baru (`antinyeri`) |
| `[4]` | `POST 200` | `//master/category/get-all` | Mengambil seluruh kategori (bukti pendukung skema Kategori) |
| `[6]` | `POST 200` | `//master/product/create` | Membuat produk baru (`paracetamol`) |
| `[8]` | `POST 200` | `//master/product/get-all-paged` | Sinkronisasi awal daftar produk (`updatedAtStartAt: -30000`) |
| `[10]` | `POST 200` | `//master/product/get-all-paged` | Sinkronisasi inkremental daftar produk (`updatedAtStartAt: 1795787184887`) |

### Entri yang Diabaikan (Sesuai Tugas)
- **`/auth/session/check-status`**: Ordinal `[0]`, `[1]`, `[12]`, `[13]`, `[15]`, `[16]`, `[18]`, `[19]`, `[21]`, `[22]`, `[24]`.
- **Tracker / Telemetry (`ingest.sleekplan.com`)**: Ordinal `[11]`, `[14]`, `[17]`, `[20]`, `[23]`, `[25]`.
- **CORS Preflight (`OPTIONS 204`)** untuk endpoint target: Ordinal `[3]`, `[5]`, `[7]`, `[9]` (tanpa body request/response).

### Pola Transport & Header Umum (Observasi)
- **URL Double-Slash:** Seluruh endpoint API memakai path dengan prefix `//master/...` (mis. `https://api.apotekdigital.com//master/product/create`).
- **Tenant Header:** `apotek-id: qweqwr` dikirim pada setiap request API.
- **Auth Header:** Menggunakan custom header `temp1: Bearer [REDACTED]` (bukan header standar `Authorization`).
- **Backend Stack (Observasi Header Response):** `x-powered-by: Express`, `server: Google Frontend`, `via: 1.1 google`, `x-cloud-trace-context`.

---

## 2. Ringkasan Kontrak Endpoint Fokus

### 2.1 `POST //master/category/create` — Ordinal `[2]`
- **Request Body (`29 B`):**
  ```json
  {
    "data": {
      "name": "antinyeri"
    }
  }
  ```
- **Response Body (`59 B`, `200 OK`):**
  ```json
  {
    "message": "thank you",
    "categoryId": "-P7SF6y5s9zqph41NOPm"
  }
  ```

### 2.2 `POST //master/category/get-all` — Ordinal `[4]` *(Bukti Pendukung)*
- **Request Body (`2 B`):** `{}`
- **Response Body (`157 B`, `200 OK`):**
  ```json
  {
    "message": "thank you",
    "data": {
      "-P7SF6y5s9zqph41NOPm": {
        "createdAt": 1795787095949,
        "key": "-P7SF6y5s9zqph41NOPm",
        "name": "antinyeri",
        "updatedAt": 1795787095949
      }
    }
  }
  ```

### 2.3 `POST //master/product/create` — Ordinal `[6]`
- **Request Body (`1011 B`):** Wrapper berisi `{ "data": { ...30 fields... }, "ignoreBarcodeDuplicatedWarning": false }`.
  - **Observasi:** `ignoreBarcodeDuplicatedWarning` dikirim ganda, baik di level root payload maupun di dalam objek `data`.
- **Response Body (`908 B`, `200 OK`):**
  ```json
  {
    "message": "thank you",
    "productId": "-P7SF_-VL0iZtUV4w84Y",
    "productData": { "...28 fields..." }
  }
  ```

### 2.4 `POST //master/product/get-all-paged` — Ordinal `[8]` & `[10]`
- **Request Body:**
  - Ordinal `[8]` (`46 B`): `{"updatedAtStartAt": -30000, "searchAfter": null}`
  - Ordinal `[10]` (`53 B`): `{"updatedAtStartAt": 1795787184887, "searchAfter": null}`
  - **Derivasi Mekanisme Sync:** `updatedAt` produk adalah `1795787214887` (`2026-11-27T13:46:54.887Z`), sedangkan request `[10]` mengirim `1795787184887` (`1795787214887 - 30000`). Ini menunjukkan klien selalu menerapkan **buffer mundur 30.000 ms (30 detik)** pada `updatedAtStartAt` (termasuk `-30000` saat awal) untuk mencegah data terlewat akibat jeda indeksasi atau selisih jam.
- **Response Body (`1278 B`, `200 OK` — identik pada `[8]` & `[10]`):**
  ```json
  {
    "message": "thank you",
    "data": {
      "-P7SF_-VL0iZtUV4w84Y": { "...36 fields..." }
    },
    "searchAfter": null,
    "allProductCount": 1
  }
  ```
  - **Observasi:** `data` berbentuk dictionary/map dengan key berupa `productId` (bukan array), disertai cursor paginasi `searchAfter` dan total hit `allProductCount`.

---

## 3. Pemetaan Skema JSON Entitas

### 3.1 Entitas Kategori (`Category`)

Sumber: `[2]` (`category/create`), `[4]` (`category/get-all`), dan relasi `categories[]` pada `[6]`, `[8]`, `[10]`.

| Field | Tipe JSON | Konteks Kemunculan | Nilai Contoh (Observasi) | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `string` | `create` req (`data.name`), `get-all` res, `product.categories[]` | `"antinyeri"` | Nama kategori. |
| `categoryId` | `string` | `create` res (root) | `"-P7SF6y5s9zqph41NOPm"` | ID unik yang dihasilkan server (format push ID 20 karakter diawali `-`, khas Firebase RTDB). |
| `key` | `string` | `get-all` res, `product.categories[]` | `"-P7SF6y5s9zqph41NOPm"` | Identik dengan `categoryId`; juga dipakai sebagai key map pada `data` di `get-all`. |
| `createdAt` | `integer` | `get-all` res | `1795787095949` | Timestamp Unix epoch milidetik (`2026-11-27T13:44:55.949Z`). |
| `updatedAt` | `integer` | `get-all` res | `1795787095949` | Timestamp Unix epoch milidetik pembaruan terakhir. |

**Skema Referensi Kategori di dalam Produk (`categories[]`):**
```json
{
  "key": "-P7SF6y5s9zqph41NOPm",
  "name": "antinyeri"
}
```
- **Observasi:** Produk menyimpan denormalisasi parsial kategori (`key` + `name`) dalam bentuk array `categories`, sehingga satu produk berpotensi memiliki lebih dari satu kategori.

---

### 3.2 Entitas Produk (`Product`)

Sumber: `[6]` (`product/create` request `data` berisi **30 field**; response `productData` berisi **28 field**) dan `[8]`/`[10]` (`get-all-paged` `data[productId]` berisi **36 field**). Total terdapat **41 field unik** di seluruh siklus hidup payload yang teramati.

#### A. Identitas, Kepemilikan & Metadata Search Index
| Field | Tipe | `create` Req | `create` Res | `get-all-paged` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `key` | `string` | - | Ya | Ya | `"-P7SF_-VL0iZtUV4w84Y"` | Primary key produk (juga key map pada `data` di `get-all-paged`). |
| `productId` | `string` | - | *(di root)* | Ya | `"-P7SF_-VL0iZtUV4w84Y"` | Identik dengan `key`; berada di root respons `create` dan di dalam dokumen `get-all-paged`. |
| `apotekId` | `string` | - | - | Ya | `"qweqwr"` | ID tenant/apotek pemilik produk. |
| `_esid` | `string` | - | - | Ya | `"qweqwr/-P7SF_-VL0iZtUV4w84Y"` | ID dokumen Elasticsearch (`<apotekId>/<productId>`). |
| `_esindex` | `string` | - | - | Ya | `"ad-prod-master-product-default"` | Nama index Elasticsearch sumber query `get-all-paged`. |
| `indexedAt` | `string` | - | - | Ya | `"2026-11-27T13:46:55.515804505Z"` | Timestamp ISO-8601 UTC presisi nanodetik saat diindeks ke ES. |
| `createdAt` | `integer` | - | Ya | Ya | `1795787214887` | Epoch ms waktu pembuatan (`2026-11-27T13:46:54.887Z`). |
| `updatedAt` | `integer` | - | Ya | Ya | `1795787214887` | Epoch ms waktu pembaruan terakhir. |
| `globalDataEnriched` | `object` | - | - | Ya | `{"manufacturerName": null}` | Objek hasil pengayaan/normalisasi data global pada read-model. |

#### B. Informasi Dasar & Atribut Farmasi
| Field | Tipe | `create` Req | `create` Res | `get-all-paged` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `name` | `string` | Ya | Ya | Ya | `"paracetamol"` | Nama produk. |
| `type` | `string` | Ya | Ya | Ya | `"Obat"` | Jenis produk. |
| `sku` | `string` | Ya | Ya | Ya | `"1234"` | Kode SKU internal. |
| `barcode` | `string` | Ya | Ya | Ya | `"789"` | Kode barcode produk. |
| `nie` | `string` | Ya | Ya | Ya | `""` | Nomor Izin Edar (BPOM). String kosong tetap dipertahankan saat disimpan. |
| `manufacturer` | `string` | Ya | Ya | Ya | `"AFI Farma"` | Nama pabrikan/produsen. |
| `sediaan` | `string` | Ya | Ya | Ya | `"500g"` | Bentuk/kekuatan sediaan. |
| `zatAktif` | `string` | Ya | Ya | Ya | `"paracetamol"` | Kandungan zat aktif. |
| `drugClassification` | `string` | Ya | Ya | Ya | `"biasa"` | Golongan obat (mis. bebas/keras/dll.). |
| `isPrescriptionRequired` | `boolean` | Ya | Ya | Ya | `false` | Penanda wajib resep dokter. |
| `indication` | `null` *(unknown non-null type)* | Ya | - | - | `null` | Indikasi medis. Dieliminasi di response karena bernilai `null`. |
| `notes` | `string` | Ya | Ya | Ya | `""` | Catatan produk. String kosong tetap dipertahankan. |

#### C. Relasi Entitas
| Field | Tipe | `create` Req | `create` Res | `get-all-paged` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `categories` | `array<object>` | Ya | Ya | Ya | `[{"key":"-P7SF6y5s9zqph41NOPm","name":"antinyeri"}]` | Daftar referensi Kategori (lihat §3.1). |
| `rackLocation` | `object` | Ya | Ya | Ya | `{"key":"key_rack_1","name":"Gudang Utama - Rak 1"}` | Referensi Rak penyimpanan (lihat §3.4). |
| `packagingUnits` | `array<object>` | Ya | Ya | Ya | `[{"key":"key_strip","label":"Strip","isDefault":true,"dividend":1,"divisor":1}]` | Daftar Satuan & konversi (lihat §3.3). |
| `bpomReportingPackagingUnitKey` | `null` *(unknown non-null type)* | Ya | - | - | `null` | Key satuan pelaporan BPOM. Dieliminasi di response karena `null`. |

#### D. Harga, Pajak & Komisi
| Field | Tipe | `create` Req | `create` Res | `get-all-paged` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `priceBuyRef` | `number` (`int`) | Ya | Ya | Ya | `1000` | Harga beli referensi (HNA/modal acuan). |
| `priceHet` | `number` (`int`) | Ya | Ya | Ya | `2500` | Harga Eceran Tertinggi (HET). |
| `priceSellType` | `string` | Ya | Ya | Ya | `"automatic"` | Mode penetapan harga jual. |
| `priceSells` | `array<object>` | Ya | Ya | Ya | Lihat §3.5 | Daftar aturan/tier harga jual. |
| `onlinePriceSells` | `array` | Ya | - | - | `[]` | Daftar harga jual kanal online. Array kosong tidak dikembalikan pada response. |
| `priceBuyHistory` | `array` | - | - | Ya | `[]` | Riwayat harga beli yang disediakan pada read-model `get-all-paged`. |
| `taxId` | `string` | Ya | Ya | Ya | `"ppn"` | Kode jenis pajak produk. |
| `salesCommisionType` | `string` | Ya | Ya | Ya | `"none"` | Jenis komisi penjualan *(perhatikan ejaan API: `Commision` dengan satu `s`)*. |
| `salesCommisionValue` | `null` *(unknown non-null type)* | Ya | - | - | `null` | Nilai komisi penjualan. Dieliminasi di response karena `null`. |

#### E. Pengaturan Stok, Katalog & Kontrol Request
| Field | Tipe | `create` Req | `create` Res | `get-all-paged` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `stock` | `object` | - | - | Ya | Lihat §4 | Ringkasan & peta stok per batch/gudang. |
| `stockMinimum` | `number` (`int`) | Ya | Ya | Ya | `2` | Ambang batas stok minimum. |
| `stockMaximum` | `number` (`int`) | Ya | Ya | Ya | `5` | Ambang batas stok maksimum. |
| `targetRestockPeriod` | `number` (`int`) | Ya | Ya | Ya | `7` | Target periode restock (kemungkinan satuan hari — *inferensi*). |
| `allowedToSell` | `boolean` | Ya | Ya | Ya | `true` | Status apakah produk boleh dijual. |
| `displayInCatalog` | `boolean` | Ya | Ya | Ya | `false` | Status tampil di katalog. |
| `ignoreBarcodeDuplicatedWarning` | `boolean` | Ya *(root & `data`)* | - | - | `false` | Flag kontrol validasi duplikasi barcode saat `create`; tidak dipersistensi. |

> **Observasi Perilaku Sanitasi Backend:**
> 1. Seluruh field request bernilai `null` (`indication`, `salesCommisionValue`, `bpomReportingPackagingUnitKey`) serta `onlinePriceSells: []` **dihilangkan** pada response `create` maupun `get-all-paged`.
> 2. Sebaliknya, string kosong `""` (`nie`, `notes`, dan field di dalam `priceSells[1]`) **tetap dipertahankan**.

---

### 3.3 Entitas Satuan (`packagingUnits` dengan `dividend` & `divisor`)

Teramati identik pada request `[6]`, response `[6]`, dan response `[8]`/`[10]`:
```json
"packagingUnits": [
  {
    "key": "key_strip",
    "label": "Strip",
    "isDefault": true,
    "dividend": 1,
    "divisor": 1
  }
]
```

| Field | Tipe JSON | Nilai Teramati | Status & Penjelasan |
| :--- | :--- | :--- | :--- |
| `key` | `string` | `"key_strip"` | **Observasi:** Identifier satuan dengan prefiks `key_` (berbeda dari format push ID `-P7SF...`). |
| `label` | `string` | `"Strip"` | **Observasi:** Label nama satuan yang ditampilkan ke pengguna. |
| `isDefault` | `boolean` | `true` | **Observasi:** Menandai apakah satuan ini merupakan satuan dasar/default produk. |
| `dividend` | `number` (`int`) | `1` | **Observasi:** Pembilang rasio konversi satuan (`1`). **Inferensi:** Bersama `divisor`, membentuk bilangan rasional `dividend / divisor` relatif terhadap satuan dasar (`isDefault: true`), sehingga konversi bertingkat seperti `1 Box = 10 Strip` (`dividend: 10, divisor: 1`) atau sub-satuan `1 Tablet = 1/10 Strip` (`dividend: 1, divisor: 10`) dapat direpresentasikan secara eksak tanpa galat pembulatan floating-point. |
| `divisor` | `number` (`int`) | `1` | **Observasi:** Penyebut rasio konversi satuan (`1`). |

- **Field Terkait di Produk:** `bpomReportingPackagingUnitKey` (bernilai `null` pada `[6]`), yang secara penamaan merujuk pada `packagingUnits[].key` untuk kebutuhan pelaporan BPOM.
- **Unknown:** Arah pasti konversi (`multiplier = dividend / divisor` vs sebaliknya) belum dapat dibuktikan secara empiris karena capture ini hanya memuat satu satuan dasar dengan rasio `1/1`.

---

### 3.4 Entitas Rak (`rackLocation`)

Teramati identik pada request `[6]`, response `[6]`, dan response `[8]`/`[10]`:
```json
"rackLocation": {
  "key": "key_rack_1",
  "name": "Gudang Utama - Rak 1"
}
```

| Field | Tipe JSON | Nilai Teramati | Status & Penjelasan |
| :--- | :--- | :--- | :--- |
| `key` | `string` | `"key_rack_1"` | **Observasi:** Identifier unik rak berprefiks `key_`. |
| `name` | `string` | `"Gudang Utama - Rak 1"` | **Observasi:** Nama tampilan rak; menggabungkan nama gudang dan nama rak dengan pemisah `" - "`. |

- **Observasi:** Pada skema Produk, `rackLocation` berbentuk objek tunggal (relasi 1-produk ke 1-rak), berbeda dengan `categories` dan `packagingUnits` yang berbentuk array.
- **Unknown:** Apakah `rackLocation` dapat bernilai `null` atau `{}` bila rak belum dipilih, serta apakah ada master endpoint terpisah untuk daftar rak, tidak teramati dalam HAR ini.

---

### 3.5 Entitas Harga Jual (`priceSells`)

#### Perbandingan Request vs Response (Observasi Penting)

**Pada Request `POST //master/product/create` (`[6]`):**
```json
"priceSells": [
  {
    "minQty": null,
    "unitLabel": null,
    "membershipCode": null,
    "notes": null,
    "value": 2500
  },
  {
    "minQty": 1,
    "unitLabel": "",
    "membershipCode": "",
    "notes": "",
    "value": 15000
  }
]
```

**Pada Response `product/create` (`[6]`) & `product/get-all-paged` (`[8]`, `[10]`):**
```json
"priceSells": [
  {
    "value": 2500
  },
  {
    "notes": "",
    "unitLabel": "",
    "membershipCode": "",
    "value": 15000,
    "minQty": 1
  }
]
```

#### Skema Field `priceSells[]`

| Field | Tipe JSON | `create` Req | Tersimpan / `get-all-paged` | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `value` | `number` (`int`) | Ya | Ya | `2500` (`[0]`), `15000` (`[1]`) | Nominal harga jual. |
| `minQty` | `integer \| null` | Ya | Hanya jika non-`null` | `null` (`[0]`), `1` (`[1]`) | Kuantitas minimum berlakunya harga (grosir/tiering). |
| `unitLabel` | `string \| null` | Ya | Hanya jika non-`null` | `null` (`[0]`), `""` (`[1]`) | Label satuan target untuk aturan harga ini (merujuk `packagingUnits[].label` — *inferensi*). |
| `membershipCode` | `string \| null` | Ya | Hanya jika non-`null` | `null` (`[0]`), `""` (`[1]`) | Kode segmen/member khusus untuk aturan harga ini. |
| `notes` | `string \| null` | Ya | Hanya jika non-`null` | `null` (`[0]`), `""` (`[1]`) | Catatan tambahan untuk tier harga. |

- **Derivasi & Pola:**
  1. Elemen indeks `0` (`{"value": 2500}`) memiliki nilai yang sama persis dengan `priceHet` (`2500`) saat `priceSellType` bernilai `"automatic"`, dan seluruh field kondisionalnya dikirim sebagai `null` lalu dipangkas oleh backend sehingga hanya menyisakan `value`.
  2. Elemen indeks `1` merupakan entri aturan harga tambahan (`value: 15000`, `minQty: 1`) di mana field string kosong `""` dipertahankan oleh backend.
- **Unknown:** Skema item di dalam `onlinePriceSells` (yang pada capture ini berupa `[]`) dan bagaimana backend mencocokkan `unitLabel` dengan `packagingUnits` saat produk memiliki multi-satuan belum teramati.

---

## 4. Analisis Struktur Objek `stock` pada `get-all-paged`

Pada response `POST //master/product/get-all-paged` (ordinal `[8]` dan `[10]`), setiap produk menyertakan objek `stock` yang **tidak ada** pada request maupun response `product/create`:

```json
"stock": {
  "values": {},
  "warehouseIds": {},
  "ownerIds": {},
  "expireDates": {},
  "batchCodes": {},
  "qtysum": 0
}
```

### Pemetaan Field `stock`

| Field | Tipe JSON (Observasi) | Nilai Teramati | Penjelasan (Memisahkan Observasi, Inferensi & Unknown) |
| :--- | :--- | :--- | :--- |
| `values` | `object` (map) | `{}` | **Observasi:** Map kosong pada produk baru. **Inferensi:** Menyimpan jumlah kuantitas stok per bucket/lot stok dengan key unik baris stok (`<stockBucketKey>: <qty>`), selaras dengan struktur map paralel pada keempat field pasangan di bawah. |
| `warehouseIds` | `object` (map) | `{}` | **Observasi:** Map kosong. **Inferensi:** Memetakan `<stockBucketKey>` yang sama ke ID gudang (`warehouseId`), memungkinkan agregasi atau filter stok per gudang tanpa mengubah struktur datar dokumen Elasticsearch. |
| `ownerIds` | `object` (map) | `{}` | **Observasi:** Field tambahan yang muncul bersama 5 field utama pada payload `get-all-paged`. **Inferensi:** Memetakan `<stockBucketKey>` ke ID pemilik stok (mis. kepemilikan konsinyasi/cabang). |
| `expireDates` | `object` (map) | `{}` | **Observasi:** Map kosong. **Inferensi:** Memetakan `<stockBucketKey>` ke tanggal kedaluwarsa batch tersebut untuk pelacakan FEFO (*First Expired First Out*). |
| `batchCodes` | `object` (map) | `{}` | **Observasi:** Map kosong. **Inferensi:** Memetakan `<stockBucketKey>` ke string nomor batch/lot pabrik. |
| `qtysum` | `number` (`int`) | `0` | **Observasi:** Integer bernilai `0` pada produk yang belum memiliki stok masuk. **Derivasi/Inferensi:** Nilai agregat total kuantitas seluruh entri pada `values`, diprekomputasi agar listing `get-all-paged` dapat langsung menampilkan/mengurutkan total stok tanpa menjumlahkan sub-map di klien. |

### Mengapa Bentuknya Map Paralel (Struct-of-Maps), Bukan Array of Objects?
- **Inferensi Arsitektur (Firebase RTDB + Elasticsearch):** Pola ID `-P7SF...` dan objek map berkey ID pada `/master/category/get-all` serta `/master/product/get-all-paged` sangat konsisten dengan model data **Firebase Realtime Database**, di mana koleksi direpresentasikan sebagai *object map* (`{ "<id>": <value> }`) alih-alih array agar pembaruan atomik per-key (`stock/values/<bucketId>`) dapat dilakukan tanpa konflik indeks array, lalu disinkronkan langsung ke Elasticsearch (`_esindex: ad-prod-master-product-default`).

---

## 5. Batasan Bukti & Unknowns (Untuk Riset Lanjutan)

Karena `artifacts/01-master-produk.har` hanya merekam pembuatan **1 kategori** dan **1 produk baru tanpa stok** (`qtysum: 0`, 1 satuan dasar `Strip`), beberapa detail berikut masih berstatus **UNKNOWN** dan memerlukan capture HAR lanjutan:

1. **Isi Terisi pada `stock`:** Format key bucket stok (`<stockBucketKey>`) serta tipe nilai eksak di dalam `values` (int vs float/string), `expireDates` (epoch ms vs string ISO), `warehouseIds`, `ownerIds`, dan `batchCodes` saat produk sudah memiliki transaksi stok masuk/pembelian/opname.
2. **Multi-Satuan (`packagingUnits`):** Perilaku aktual `dividend` dan `divisor` saat terdapat >1 satuan (mis. Strip + Box + Tablet) dan pengisian `bpomReportingPackagingUnitKey`.
3. **Varian `priceSells` & `onlinePriceSells`:** Pengisian non-kosong untuk `unitLabel`, `membershipCode`, `minQty > 1`, mode `priceSellType` selain `"automatic"`, serta skema elemen `onlinePriceSells`.
4. **Paginasi `get-all-paged`:** Tipe dan format nilai `searchAfter` ketika jumlah produk melebihi satu halaman (`allProductCount > pageSize`).
5. **Master Rak & Gudang:** Endpoint pengelola data Rak (`rackLocation`) dan Gudang (`warehouseIds`).
