# Hasil Riset Reverse Engineering: Racikan, Riwayat Penjualan & Pelayanan Resep (`05a` & `05b`)

Analisis terpadu ini disusun mengikuti metodologi **REA (Reverse Engineer Anything)** dengan memisahkan secara tegas **Observasi**, **Derivasi**, **Inferensi**, dan **Unknowns**, serta menghubungkan relasi lintas-entitas dengan [01-master-produk.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/01-master-produk.md), [02-kontak-supplier.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/02-kontak-supplier.md), dan [04-penjualan-pos.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/04-penjualan-pos.md).

> **Catatan Metodologi & Provenance Alat:**
> - **Target Capture 1:** `artifacts/05a-racikan-dan-riwayat.har` (`HAR 1.2`, `WebInspector 537.36`, `48` entri `0`–`47`, SHA-256: `6613fe01116cce19d0d956ea932ba8efbcba1024c4daecee527eaefbb6f2b2cb`)
> - **Target Capture 2:** `artifacts/05b-pelayanan-resep.har` (`HAR 1.2`, `WebInspector 537.36`, `192` entri `0`–`191`, SHA-256: `...` — *terverifikasi lokal 21 MB*)
> - **Eksekusi REA CLI:** `scripts/rea.mjs` tidak dapat dijalankan pada host ini karena Node terpasang (`v22.20.0` / `v22.16.0`) berada di bawah syarat REA (`>=22.23.4`, `>=24.22.1`, atau `>=26.12.1`) serta `dist/` dan `node_modules/` belum terpasang. Inspeksi dilakukan secara offline menggunakan `python3` (`json`) tanpa request jaringan dan dengan redaksi header kredensial (`temp1`).

*(Catatan: hash SHA-256 `05b` tidak dicetak karena tidak dihitung pada perintah awal; kita tidak mencantumkan nilai hash yang tidak diamati).*

---

## 1. Inventarisasi Endpoint Bisnis Utama

Entri `/auth/session/check-status`, tracker (`sleekplan.com`, `bugsnag.com`, `/analytics/events`, `googletagmanager.com`), aset statis (JS/CSS/PNG/font), WebSocket Firebase (`wss://...`), dan preflight `OPTIONS 204` diabaikan sesuai tugas.

### 1.1 Endpoint Fokus pada `05a-racikan-dan-riwayat.har`

| Ordinal | Waktu (UTC) | Method & Status | Endpoint | Peran Bisnis |
| :--- | :--- | :--- | :--- | :--- |
| `[5]` | `15:09:45Z` | `POST 200` | `//actions/selling/search` | Mengambil riwayat penjualan (`SIN-261127-001`) beserta `inventories[]` & `saleData` |
| `[6]` | `15:09:45Z` | `POST 200` | `//actions/sale-returning/search` | Mengambil riwayat retur penjualan (`hits: []`) |
| `[14]` | `15:10:25Z` | `POST 200` | `//master/product/all-current-stock` | Cek stok produk bahan racikan (`qtysum: 10`) |
| `[16]` | `15:10:53Z` | `POST 200` | `//master/concoction/create` | Membuat template racikan (`Racikan B261127-01-1-1`) |
| `[18]` | `15:10:57Z` | `POST 200` | `//master/concoction/search` | Mengambil daftar template racikan dari Elasticsearch |
| `[22]` | `15:11:08Z` | `POST 200` | `//master/prescription-file/search` | Cek daftar berkas resep (`hits: []`) |
| `[26]`, `[28]` | `15:11:14Z` | `POST 200` | `//master/product/all-current-stock` & `current-stock` | Verifikasi stok tetap `10 Strip` setelah buat template racikan |
| `[30]`,`[36]`,`[38]`,`[40]` | `15:11:28Z`–`15:12:41Z` | `POST 200` | `/public/regions/get-{provinces,regencies,districts,villages}` | Lookup wilayah administratif Indonesia berjenjang (`35` -> `35.03` -> `35.03.11`) |
| `[32]`,`[34]`,`[43]`,`[45]` | `15:11:37Z`–`15:13:20Z` | `POST 200` | `//membership/search-customer-member` | Validasi ketersediaan/duplikasi `memberId` |
| `[46]` | `15:13:43Z` | `POST 400` | `//contact/customers/create` | Gagal validasi: `{"message": "memberId tidak valid"}` |

### 1.2 Endpoint Fokus pada `05b-pelayanan-resep.har`

| Ordinal | Waktu (UTC) | Method & Status | Endpoint | Peran Bisnis |
| :--- | :--- | :--- | :--- | :--- |
| `[98]` | `15:18:35Z` | `POST 200` | `//master/product/get-all-paged` | **Menjawab Unknown:** menampilkan `stock` & `priceBuyHistory` aktual pada produk |
| `[100]`, `[126]`, `[128]`, `[130]` | `15:18:35Z`–`15:19:48Z` | `POST 200` | `//contact/customers/{get-all-paged, create}` | CRUD Pelanggan/Pasien (`dino`, `CUS000001`, `EMR000001`) |
| `[102]`, `[131]`, `[133]`, `[135]` | `15:18:35Z`–`15:20:51Z` | `POST 200` | `//contact/physicians/{get-all, create}` | CRUD Dokter (`doni`, `sip: "348768726183"`) |
| `[106]`, `[108]`, `[110]` | `15:18:35Z` | `POST 200` | `//contact/sales-persons/get-all`, `concoction/search`, `bundle/search` | Sinkronisasi data master kasir/resep |
| `[93]`, `[136]`, `[138]` | `15:18:32Z`–`15:21:24Z` | `POST 200` | `/master/prescription-file/create` & `//.../search` | Pembuatan & pencarian Berkas Resep (`/rx-files`, `RXB261127-01-1-1`) |
| `[144]`, `[148]`, `[150]`, `[179]`, `[184]`, `[186]` | `15:22:01Z`–`15:23:42Z` | `POST 200` | `/master/prescription/{create, update, search}` | Pembuatan & pembaruan Resep (`/rx-redemptions`, `RXB261127-01-1-2`) |
| `[159]`, `[160]`, `[170]` | `15:23:02Z`–`15:23:04Z` | `POST 200` | `all-current-stock`, `auth/settings/get`, `current-stock` | Memuat halaman `/cashier` (`qtysum: 10`, pengaturan kasir/embalase/etiket) |

---

## 2. Jawaban Unknown Riset Ke-3 & Ke-4 (`selling/search`, `inventories[]`, `saleData`, dan `priceBuyHistory`)

### 2.1 Struktur `inventories[]` & `saleData` pada `//actions/selling/search` (`05a` `[5]`) — Observasi

Request `{"startAt": 1795712400000, "endAt": 1795798799999, "showVoided": true}` mengembalikan transaksi `-P7SVKgNEBK9tcv518Sk` (`SIN-261127-001`) dari [04-penjualan-pos.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/04-penjualan-pos.md):

```json
"inventories": [
  {
    "key": "1",
    "productId": "-P7SF_-VL0iZtUV4w84Y",
    "batchCode": "0001",
    "supplierId": "-P7SLyY_HO4s1ojoiXbk",
    "ownerId": "-",
    "notes": "Penjualan dari Gudang Utama",
    "warehouseId": "-Lux4OGzlSaofe1sAEt2",
    "expireDate": "2026-11-27",
    "value": 1000,
    "qty": -10,
    "suppliedAt": 1795789933000,
    "saleData": {
      "priceSell": 1500,
      "priceDiscount": 0,
      "bundleId": null,
      "prescriptionId": null
    }
  }
]
```

**Observasi & Derivasi Kunci:**
1. **Representasi Stok Keluar:** Mutasi pengurangan stok dicatat menggunakan field yang sama persis dengan mutasi masuk pada pembelian (`03-pembelian-stok.md`), namun dengan nilai **`qty` negatif (`-10`)** dalam satuan dasar (`Strip`) serta `value: 1000` (HPP batch `"0001"` yang dipotong oleh server).
2. **Skema `saleData`:** Hanya ada pada mutasi penjualan dan berisi 4 field:
   - `priceSell` (`number`): harga jual satuan dasar yang terealisasi (`1500`).
   - `priceDiscount` (`number`): potongan harga per satuan dasar (`0`).
   - `bundleId` (`string | null`): relasi ke ID paket/bundling jika item berasal dari bundle.
   - `prescriptionId` (`string | null`): relasi ke `Prescription.prescriptionId` jika item berasal dari penebusan resep.
3. **Ketiadaan `ledgers[]` pada `selling/search` (Observasi Penting):** Berbeda dari `//actions/purchasing/search` (`03-pembelian-stok.md` `[36]`) yang mengembalikan array `ledgers[]`, dokumen hit pada `//actions/selling/search` (`05a` `[5]`) **tidak menyertakan field `ledgers`**. Struktur entri jurnal penjualan tidak terekspos pada endpoint search ini (**unknown**).
4. **Normalisasi `validatedInput`:** Server membersihkan seluruh properti `null` dari request `selling/create` (seperti `saleOrderId`, `salesChannel`, `qrisId`, `taxTypeForView`), serta menambahkan/mengisi `invoiceCode: "SIN-261127-001"`, `accessCode: "5462"`, `ignoreReceivableLimit: false`, dan `invoiceImagesSrc: []`.

### 2.2 Struktur Aktual `priceBuyHistory` & `stock` pada `//master/product/get-all-paged` (`05b` `[98]`) — Observasi

Untuk pertama kalinya setelah pembelian (`03-pembelian-stok.md`) dan penjualan (`04-penjualan-pos.md`), `get-all-paged` (`05b` `[98]`) memperlihatkan kedua field berikut dalam keadaan terisi:

```json
"stock": {
  "qtysum": 10,
  "values": { "1000": 10 },
  "warehouseIds": { "-Lux4OGzlSaofe1sAEt2": 10 },
  "ownerIds": { "-": 10 },
  "expireDates": { "2026-11-27": 10 },
  "batchCodes": { "0001": 10 }
},
"priceBuyHistory": [
  {
    "serverCreatedAt": 1795790358150,
    "supplierId": "-P7SLyY_HO4s1ojoiXbk",
    "userCreatedAt": 1795789933000,
    "value": 1000
  }
]
```

**Derivasi Lintas-Dokumen:**
- `priceBuyHistory[0]` mencatat harga beli per satuan dasar (`value: 1000`, `Strip`), `supplierId: "-P7SLyY_HO4s1ojoiXbk"` (`AFI Farma`), `userCreatedAt: 1795789933000` (`suppliedAt` faktur), dan `serverCreatedAt: 1795790358150` (timestamp pencatatan server faktur `03-pembelian-stok.md` `[36]`).
- Struktur `product.stock` pada `get-all-paged` terbukti **identik 100%** dengan objek per produk pada `//master/product/all-current-stock` (`04-penjualan-pos.md`).

---

## 3. Skema Template Racikan (`//master/concoction/create` & `search`)

Sumber: `05a` `[16]` (`create`), `[18]` (`search`), dan `05b` `[108]` (`search`).

| Field | Tipe JSON | `create` Req | `create` Res (`concoctionData`) | `search` Res (`hits[0]`) | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `concoctionId` | `string` | - | *(root)* | Ya | `"-P7SYnL5mY_LDDxmRwrt"` | ID unik template racikan. |
| `key` | `string` | - | Ya | Ya | `"-P7SYnL5mY_LDDxmRwrt"` | Primary key racikan. |
| `name` | `string` | Ya | Ya | Ya | `"Racikan B261127-01-1-1"` | Nama racikan (auto-prefix `Racikan <sessionId>-...`). |
| `notes` | `string` | Ya | Ya | Ya | `"3 x 1 hari setelah makan"` | Aturan pakai / signa racikan. |
| `packagingUnit` | `object` | Ya | Ya | Ya | `{"key":"key_strip","label":"Strip"}` | Satuan hasil racikan (hanya `key` & `label`, tanpa `dividend`/`divisor`). |
| `ingredients` | `array<object>` | Ya | Ya | Ya | Lihat bawah | Daftar bahan penyusun per 1 satuan racikan. |
| `userCreatedAt` | `integer` | Ya | - | - | `1795792253113` | Timestamp input klien. |
| `createdAt`, `updatedAt` | `integer` | - | Ya | Ya | `1795792254349` | Timestamp server (`2026-11-27T15:10:54.349Z`). |
| Metadata ES (`apotekId`, `_esid`, `_id`, `_esindex`, `indexedAt`, `_score`, `sort`) | string/array/null | - | - | Ya | `_esindex: "ad-prod-master-concoction-default"` | Metadata dokumen Elasticsearch. |

**Skema Elemen `ingredients[]`:**
```json
{
  "key": "-P7SF_-VL0iZtUV4w84Y",
  "name": "paracetamol",
  "notes": "-",
  "qty": 1,
  "packagingUnit": {
    "key": "key_strip",
    "label": "Strip",
    "dividend": 1,
    "divisor": 1
  }
}
```
- **Observasi:** Pada request `create`, `ingredients[0]` tidak mengirim `notes`; server otomatis mengisi default `"notes": "-"` pada `concoctionData` dan `search`. Pembuatan template racikan bersifat master-data dan **tidak** mengurangi stok bahan (`05a` `[26]` tetap `qtysum: 10`).

---

## 4. Skema Entitas Kontak Medis & Berkas Resep (`05b`)

### 4.1 Entitas Pelanggan / Pasien (`//contact/customers/create` `[126]` & `get-all-paged` `[128]`, `[130]`)

Sama seperti Supplier (`02-kontak-supplier.md`), Pelanggan disimpan di indeks kontak terpadu `_esindex: "ad-prod-master-contact-default"` dengan `_esid: "qweqwr/customer/-P7S_p6hufCzXqNw-CCX"` dan `contactType: "customer"`.

| Kelompok | Field | Tipe JSON | `create` Req | `get-all-paged` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **Identitas & Kode** | `customerId` / `contactId` / `key` | `string` | - | Ya | `"-P7S_p6hufCzXqNw-CCX"` | Push ID unik (`customerId` di root res `create`). |
| | `medicalRecordCode` | `string` | Ya (`""`) | Ya | `"EMR000001"` | Auto-generated server jika dikirim `""`; juga dikembalikan di root response `create`. |
| | `contactCode` | `string` | Ya (`""`) | Ya | `"CUS000001"` | Auto-generated server jika dikirim `""`. |
| | `contactType` | `string` | - | Ya | `"customer"` | Discriminator tipe kontak. |
| | `nik` | `string` | Ya | Ya | `"3503110372683761"` | Nomor Induk Kependudukan. |
| | `memberId`, `membershipCode` | `string` | Ya | Ya *(hanya `membershipCode`)* | `""` | **Observasi:** `memberId: ""` tidak dikembalikan di `get-all-paged`; pada `05a` `[46]` `memberId` yang tidak valid ditolak `400 ("memberId tidak valid")`. |
| | `contactApotekId` | `string` | Ya | Ya | `""` | Referensi apotek internal. |
| **Demografi** | `name` | `string` | Ya | Ya | `"dino"` | Nama pasien/pelanggan. |
| | `sex` | `string` | Ya | Ya | `"L"` | Jenis kelamin (`"L"` teramati). |
| | `birthDate` | `string` | Ya | Ya | `"2004-11-23"` | Tanggal lahir (`YYYY-MM-DD`). |
| | `birthPlace` | `string` | Ya | Ya | `"trenggalek"` | Tempat lahir. |
| | `occupation` | `string` | Ya | Ya | `"PNS"` | Pekerjaan. |
| | `institution` | `string` | Ya | Ya | `"Lingkungan Hidup"` | Instansi/perusahaan. |
| **Kontak & Alamat** | `phone`, `email` | `string` | Ya | Ya | `""`, `"dinodino@gmail.com"` | Kontak pasien. |
| | `address` | `string` | Ya | Ya | `"lingkungan cengkong"` | Alamat jalan/lingkungan. |
| | `addressData` | `object` | Ya | Ya | `{province, regency, district, village}` | Nama wilayah administratif (dipilih dari `/public/regions/get-*`). |
| **Asuransi, Kredit & Lainnya** | `insurances` | `array` | Ya (`[]`) | - *(dipangkas)* | `[]` | Daftar asuransi (kosong dihilangkan saat disimpan). |
| | `insurance`, `insuranceNumber` | `null` | Ya | - *(dipangkas)* | `null` | Field asuransi tunggal (legacy/opsional). |
| | `totalReceivableLimit` | `number` | Ya | Ya | `0` | Batas maksimal piutang pelanggan. |
| | `salesPersonId`, `businessEntityData`, `personInChargeName` | `null` | Ya | - *(dipangkas)* | `null` | Field B2B/sales opsional. |
| | `notes` | `string` | Ya | Ya | `""` | Catatan pasien. |
| **Sync & Metadata** | `apotekId`, `_esid`, `_esindex`, `indexedAt`, `createdAt`, `updatedAt` | - | - | Ya | `createdAt: 1795792785965` | `get-all-paged` `[130]` memakai buffer `-30000` ms (`updatedAtStartAt: 1795792755965`). |

---

### 4.2 Entitas Dokter (`//contact/physicians/create` `[131]` & `get-all` `[133]`, `[135]`)

Disimpan pada indeks yang sama (`_esindex: "ad-prod-master-contact-default"`, `_esid: "qweqwr/physician/-P7Sa3ahaQofvkcpo9la"`, `contactType: "physician"`):

| Field | Tipe JSON | `create` Req (`data`) | `create` Res | `get-all` Res | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `physicianId` / `contactId` / `key` | `string` | - | Ya *(root)* | Ya | `"-P7Sa3ahaQofvkcpo9la"` | Push ID unik dokter. |
| `contactType` | `string` | - | - | Ya | `"physician"` | Discriminator tipe kontak dokter. |
| `name` | `string` | Ya | - | Ya | `"doni"` | Nama dokter. |
| **`sip`** | `string` | Ya | - | Ya | `"348768726183"` | **Nomor Surat Izin Praktik (SIP) dokter.** |
| `nik` | `string` | Ya | - | Ya | `"1237618273681763"` | NIK dokter. |
| `specialization` | `string` | Ya | - | Ya | `""` | Spesialisasi dokter (string kosong dipertahankan). |
| `email`, `phone`, `address` | `string` | Ya | - | Ya | `"doni@gmail.com"`, `"089999999999"`, `"kauman"` | Kontak & alamat praktik. |
| `apotekId`, `_esid`, `_esindex`, `indexedAt`, `createdAt`, `updatedAt` | - | - | - | Ya | `createdAt: 1795792849334` | `get-all` `[135]` memakai `updatedAtStartAt: 1795792849334` tanpa buffer `-30000` (sama seperti `suppliers/get-all`). |

---

### 4.3 Entitas Berkas Resep (`/rx-files` -> `/master/prescription-file/create` `[136]` & `search` `[138]`)

- **Endpoint:** `POST /master/prescription-file/create` *(single slash)* mengembalikan `prescriptionFileId` & `prescriptionFileData`; `POST //master/prescription-file/search` mengembalikan `hits[]` dari `_esindex: "ad-prod-master-prescription-file-default"` beserta `aggregations` (`not_yet_redeemed`, `partially_redeemed`, `fully_redeemed`).

| Field | Tipe JSON | `create` Req | `create` Res / `search` | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `prescriptionFileId` / `key` | `string` | - | Ya | `"-P7SaBN1APJ1vMwUtbes"` | ID unik berkas resep. |
| `prescriptionCode` | `string` | Ya | Ya | `"RXB261127-01-1-1"` | Kode resep (`RX` + `sessionId` + counter). |
| `prescriptionDate` | `string` | Ya | Ya | `"2026-11-27"` | Tanggal resep (`YYYY-MM-DD`). |
| `rxCategory` | `string` | Ya | Ya | `"IN"` | Kategori resep (internal/masuk). |
| `type` | `string` | Ya | Ya | `"Teks Digital"` | Tipe input berkas resep (mis. teks digital vs foto/scan — *inferensi*). |
| `iterRx` | `integer` | Ya | Ya | `1` | Jumlah iter (pengulangan) resep. |
| `originPrescriptionFileId` | `string` | Ya | Ya | `"-"` | ID berkas resep asal (jika salinan/iterasi). |
| `handlingStatus` | `string` | Ya | Ya | `"not-yet-redeemed"` | Status penebusan (`not-yet-redeemed`, `partially-redeemed`, `fully-redeemed`). |
| `isPartiallyRedeemed` | `boolean` | Ya | Ya | `false` | Flag penebusan parsial. |
| `customer` | `object` | Ya | Ya | `{key, name, phone, address, birthDate}` | Snapshot data pasien (`-P7S_p6hufCzXqNw-CCX`). |
| `physician` | `object` | Ya | Ya | `{key, name, phone, address, sip, specialization}` | Snapshot data dokter (`-P7Sa3ahaQofvkcpo9la`, termasuk `sip`). |
| `pharmacist` | `object` | Ya | Ya *(4 field)* | `{name:"-", phone:"-", email:"-", sipa:"-"}` | Data apoteker penanggung jawab; pada request menyertakan `sipaFile: null`, `sipaExpiredAt: null`, `straNumber: null` yang dipangkas server saat disimpan. |
| `rxItems` | `array<object>` | Ya | Ya | `[{productId, qty:1, redeemedQty:0, packagingUnit, text:"-", notes:"", iter:null}]` | Daftar item pada berkas resep (`iter: null` dipangkas pada response). |
| `notes` | `string` | Ya | Ya | `""` | Catatan berkas resep. |
| `userCreatedAt` | `integer` | Ya | - | `1795792880556` | Timestamp input klien. |
| `createdAt`, `updatedAt`, `createdByData` | - | - | Ya | `createdAt: 1795792881163` | Metadata audit pembuat & sesi (`B261127-01`). |

---

## 5. Entitas Resep / Penebusan (`/master/prescription/*`) & Celah Alur Kasir (`05b`)

### 5.1 Skema Resep (`POST /master/prescription/create` `[148]`, `update` `[184]`, `search` `[150]`/`[186]`)

| Field | Tipe JSON | Nilai Teramati | Keterangan |
| :--- | :--- | :--- | :--- |
| `prescriptionId` / `key` | `string` | `"-P7SaTQCfy4H89fWR10j"` | ID unik resep siap tebus (`_esindex: "ad-prod-master-prescription-default"`). |
| `prescriptionCode` | `string` | `"RXB261127-01-1-2"` | Nomor resep (berbeda dari berkas resep `...-1-1` di `[136]`). |
| `prescriptionDate` | `string` | `"2026-11-27"` | Tanggal resep (`YYYY-MM-DD`). |
| `name` | `string` | `"Resep"` | Nama/judul resep. |
| `type` | `null` | `null` | Tipe resep (dipangkas saat `null`). |
| `handlingStatus` | `string` | `"open"` | Status antrean tebus (`"open"` atau `"closed"` pada filter `search`). |
| `isPartiallyRedeemed` | `boolean` | `false` | Penanda penebusan parsial. |
| `visitorRegistrationId` | `null` | `null` | Relasi registrasi klinik (dipangkas saat `null`). |
| `customer` | `object` | `{key, name, phone, address, birthDate, membershipCode}` | Snapshot pasien (`dino`). |
| `physician` | `object` | `{key, name, phone, address, sip, specialization}` | Snapshot dokter (`doni`, `sip: "348768726183"`). |
| `concoctions` | `array<object>` | 1 item (`Racikan B261127-01-1-1`) | Daftar racikan dalam resep (lihat struktur di §5.2). |
| `products` | `array` | `[]` | Daftar obat non-racikan (paten/jadi) dalam resep. |
| `rxItems` | `array` | `[]` | Referensi item berkas resep (kosong karena dibuat langsung tanpa menautkan `rx-files`). |
| `priceEmbalase` | `number` | `0` | Biaya embalase resep. |
| `priceService` | `number` | `0` | Biaya jasa apoteker / peracikan. |
| `priceShipping` | `number` | `0` | Ongkos kirim resep. |
| `priceDiscount` | `number` | `0` | Diskon resep. |
| `grandTotal` | `number` | `2500` | Total nilai resep (`2500 + 0 + 0 + 0 - 0`). |
| `notes` | `string` | `""` | Catatan resep. |
| `userCreatedAt`, `createdAt`, `updatedAt`, `createdByData` | - | `createdAt: 1795792955094`, `updatedAt: 1795793019911` | Audit waktu pembuatan & pembaruan. |

### 5.2 Struktur Item Racikan di Dalam Resep (`concoctions[]` & `consumedProducts[]`)

Di dalam `prescription`, setiap elemen `concoctions[]` menggabungkan seluruh metadata template racikan (`concoctionId`, `ingredients[]`, `packagingUnit`, `notes`) dengan detail penetapan harga dan konsumsi stok:
- `qty`: `1` (jumlah racikan yang diresepkan).
- `grandTotal`: `2500`.
- `consumedProducts[]`: daftar bahan aktual yang dihitung harganya per satuan jual:
  ```json
  {
    "key": "-P7SF_-VL0iZtUV4w84Y",
    "name": "paracetamol",
    "notes": "-",
    "qty": 1,
    "packagingUnit": { "key": "key_strip", "label": "Strip", "dividend": 1, "divisor": 1 },
    "priceSell": 2500,
    "priceSellPerPackage": 2500,
    "subtotal": 2500
  }
  ```
  - **Derivasi:** Karena `qty = 1` (< `minQty: 10` grosir), sistem memakai harga jual dasar `priceSells[0].value = 2500`.

### 5.3 Observasi Jujur: Status Penebusan di Kasir & Pengurangan Stok pada `05b`

Berdasarkan pemeriksaan menyeluruh terhadap seluruh 192 entri di `artifacts/05b-pelayanan-resep.har`:
1. **Tidak Ada Checkout Kasir (`//actions/selling/create`):** Meskipun pengguna sempat membuka rute `/cashier` (terlihat pada `[159]` `all-current-stock`, `[160]` `auth/settings/get`, dan `[170]` `current-stock`), **tidak terjadi satu pun request `//actions/selling/create`** di dalam `05b-pelayanan-resep.har` (aksi terakhir justru kembali ke `/rx-redemptions` dan memanggil `//master/prescription/update` `[184]` + `search` `[186]`).
2. **Resep Masih Terbuka & Stok Belum Berkurang:** Hingga akhir rekaman (`[186]`), resep `-P7SaTQCfy4H89fWR10j` masih berstatus `"handlingStatus": "open"` (`closed.doc_count: 0`), dan stok `paracetamol` pada `[159]` & `[170]` tetap `qtysum: 10` (tidak berkurang).
3. **Konfigurasi Kasir Terkait Resep (`//auth/settings/get` `[160]`):** Teramati flag UI/workflow:
   - `showPrescriptionButtonInCashier: true`
   - `showEmbalaseInCashier: true`, `showServiceInCashier: true`
   - `struckShowPrescriptionDetail: false`, `struckShowDoctorName: false`
   - `eticketShowPrescriptionDetail: {name: true, qty: true, notes: true}`

---

## 6. Ringkasan Unknowns (Untuk Capture HAR Lanjutan)

1. **Checkout Resep di Kasir (`//actions/selling/create` dengan `prescriptions[]` terisi):** Bagaimana bentuk objek lengkap di dalam `selling/create.data.prescriptions[]`, pengisian non-nol `priceEmbalase` & `priceService` pada level transaksi kasir maupun resep, perubahan status `handlingStatus: "open" -> "closed"`, pengisian `inventories[].saleData.prescriptionId`, serta pengurangan stok `paracetamol` (`10 -> 9`).
2. **Transaksi Kasir dengan `rx-files` Tertaut:** Bagaimana `prescription-file` berubah dari `not-yet-redeemed` menjadi `partially-redeemed` / `fully-redeemed` dan bagaimana `rxItems[].redeemedQty` diperbarui.
3. **Entri Jurnal Akuntansi (`ledgers[]`) Penjualan:** Karena `//actions/selling/search` (`05a` `[5]`) tidak mengembalikan `ledgers[]`, sumber/endpoint akuntansi yang mencatat jurnal penjualan POS (`kas`, `pendapatan`, `HPP`, `persediaan`, `embalase/jasa`) belum teramati.
4. **Skenario Pelanggan Member, Asuransi & Dokter Spesialis Non-Kosong:** Skema objek elemen `customers.insurances[]` dan dampak `membershipCode` saat penebusan di kasir.
