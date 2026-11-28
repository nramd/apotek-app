# Hasil Riset Reverse Engineering: Penjualan Kasir / POS & Struktur Stok Aktual (`04-penjualan-pos.har`)

Analisis ini disusun mengikuti metodologi **REA (Reverse Engineer Anything)**: membedakan secara tegas antara **Observasi**, **Derivasi**, **Inferensi**, dan **Unknowns**, serta merujuk lintas-entitas ke [01-master-produk.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/01-master-produk.md) dan [03-pembelian-stok.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/03-pembelian-stok.md).

> **Catatan Metodologi & Provenance Alat:**
> - **Target Capture:** `artifacts/04-penjualan-pos.har`
> - **Format / Producer:** `HAR 1.2` (`WebInspector` `537.36`), total `21` entri (ordinal berbasis nol `0`–`20`).
> - **SHA-256 File:** `291ef07cbdebfadb06158f62bc41ed2df84175fcdacefa3499b091c44577ff5b`
> - **Eksekusi REA CLI:** `scripts/rea.mjs` (`rea inspect-web-network-capture`) tidak dapat dijalankan pada host ini karena runtime Node (`v22.20.0` / `v22.16.0`) berada di bawah batas minimum REA (`>=22.23.4`, `>=24.22.1`, atau `>=26.12.1`) serta `dist/` dan `node_modules/` belum terpasang. Pembongkaran dilakukan secara offline via `python3` (`json`) tanpa request jaringan dan dengan redaksi header kredensial (`temp1`).

---

## 1. Ruang Lingkup & Kronologi Endpoint POS

### 1.1 Entri yang Diabaikan (Sesuai Tugas)
- **`/auth/session/check-status`**: `[0]`, `[1]`, `[7]`, `[8]`, `[10]`, `[11]`, `[19]`, `[20]`.
- **Tracker / Telemetry (`ingest.sleekplan.com`)**: `[6]`, `[9]`, `[16]`.
- **Aset Font Statis (`fonts.gstatic.com`)**: `[2]`, `[3]`.
- **CORS Preflight (`OPTIONS 204`)**: `[5]`, `[13]`, `[15]`, `[18]`.

### 1.2 Endpoint Fokus Alur Kasir (`POST 200 OK`)

| Ordinal | Waktu (UTC) | Endpoint | Ukuran (Req / Res) | Peran dalam Alur POS |
| :--- | :--- | :--- | :--- | :--- |
| `[4]` | `14:52:20.182Z` | `//master/product/all-current-stock` | `76 B` / `233 B` | Mengambil stok terkini `paracetamol` saat dipilih di kasir (`qtysum: 20`) |
| `[12]` | `14:55:45.950Z` | `//actions/selling/create` | `1477 B` / `111 B` | Menyimpan transaksi penjualan POS (`10 Strip`, Rp `15.000`, `Uang Tunai`) |
| `[14]` | `14:55:51.842Z` | `//master/product/all-current-stock` | `68 B` / `242 B` | Sinkronisasi inkremental stok setelah penjualan (`qtysum: 10`) |
| `[17]` | `14:55:52.456Z` | `//master/product/current-stock` | `72 B` / `266 B` | Mengambil daftar stok per batch/ED setelah penjualan (`qtysum: 10`) |

**Observasi Mekanisme Pencarian Produk di Kasir:**
- Pada capture ini, kasir **tidak** memanggil `//master/product/get-all-paged` untuk mencari produk. Ketika produk dipilih di kasir (`[4]`), klien langsung memanggil `//master/product/all-current-stock` dengan filter `{"productIds": "-P7SF_-VL0iZtUV4w84Y", "warehouseIds": [], "updatedAtStartAt": 0}`.
- **Inferensi:** Master katalog produk (nama, `packagingUnits`, `priceSells`, barcode) sudah di-cache secara lokal di browser dari sinkronisasi `get-all-paged` sebelumnya, sedangkan validasi ketersediaan stok aktual saat transaksi kasir diambil real-time via `all-current-stock`.
- **Observasi Unik Tipe Parameter:** Pada `[4]`, `productIds` dikirim sebagai **`string`** tunggal (`"-P7SF_-VL0iZtUV4w84Y"`), sedangkan pada `[14]` dikirim sebagai **`array`** kosong (`[]`). Ini menandakan backend menerima `string` maupun `array<string>` pada field `productIds`.
- **Derivasi Sinkronisasi Delta `[14]`:** Request `[14]` mengirim `updatedAtStartAt: 1795790358150` — nilai ini **sama persis** dengan `serverCreatedAt` transaksi pembelian pada [03-pembelian-stok.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/03-pembelian-stok.md) (`[36]`), lalu server mengembalikan `lastUpdatedAt: 1795791347223` (`2026-11-27T14:55:47.223Z`) sebagai penanda sync stok berikutnya.

---

## 2. Jawaban Unknown Sebelumnya: Struktur Aktual `stock` & Status `priceBuyHistory`

### 2.1 Struktur Aktual Objek `stock` (`all-current-stock` `[4]` & `[14]`) — Observasi Langsung

Capture ini **memecahkan misteri struktur `stock`** yang sebelumnya kosong (`{}`) di `01-master-produk.md` dan `03-pembelian-stok.md`.

**Sebelum Penjualan (`[4]`, setelah pembelian `2 Box = 20 Strip` pada `03-pembelian-stok.md`):**
```json
{
  "message": "thank you",
  "lastUpdatedAt": null,
  "stocks": {
    "-P7SF_-VL0iZtUV4w84Y": {
      "qtysum": 20,
      "values": {
        "1000": 20
      },
      "warehouseIds": {
        "-Lux4OGzlSaofe1sAEt2": 20
      },
      "ownerIds": {
        "-": 20
      },
      "expireDates": {
        "2026-11-27": 20
      },
      "batchCodes": {
        "0001": 20
      }
    }
  }
}
```

**Sesudah Penjualan `10 Strip` (`[14]`):**
```json
{
  "message": "thank you",
  "lastUpdatedAt": 1795791347223,
  "stocks": {
    "-P7SF_-VL0iZtUV4w84Y": {
      "qtysum": 10,
      "values": {
        "1000": 10
      },
      "warehouseIds": {
        "-Lux4OGzlSaofe1sAEt2": 10
      },
      "ownerIds": {
        "-": 10
      },
      "expireDates": {
        "2026-11-27": 10
      },
      "batchCodes": {
        "0001": 10
      }
    }
  }
}
```

#### Koreksi Penting Terhadap Inferensi di `03-pembelian-stok.md`
Pada riset sebelumnya, sub-map di dalam `stock` diduga memakai key bucket bersama (seperti `"1"`). **Observasi di `[4]` dan `[14]` membuktikan bahwa struktur sebenarnya berbeda:**

Setiap properti map di dalam `stock` adalah **agregasi marjinal per dimensi** (*dimension-keyed quantity histogram*), di mana **key** adalah nilai dimensi tersebut (dalam string) dan **value** adalah jumlah stok (`qty` satuan dasar) yang memiliki atribut tersebut:

| Field | Format Key (Observasi) | Format Value (Observasi) | Nilai Sebelum -> Sesudah Jual | Arti |
| :--- | :--- | :--- | :--- | :--- |
| `values` | String angka HPP/harga beli per satuan dasar (`"1000"`) | `integer` (`qty`) | `{"1000": 20}` -> `{"1000": 10}` | Distribusi stok berdasarkan harga pokok (`cogsValue`) per satuan dasar (`Strip`). |
| `warehouseIds` | ID gudang (`"-Lux4OGzlSaofe1sAEt2"`) | `integer` (`qty`) | `{"-Lux4OGzlSaofe1sAEt2": 20}` -> `10` | Distribusi stok per gudang. |
| `ownerIds` | ID pemilik stok (`"-"`) | `integer` (`qty`) | `{"-": 20}` -> `{"-": 10}` | Distribusi stok per pemilik (`"-"` = tanpa owner khusus). |
| `expireDates` | String tanggal `YYYY-MM-DD` (`"2026-11-27"`) | `integer` (`qty`) | `{"2026-11-27": 20}` -> `{"2026-11-27": 10}` | Distribusi stok per tanggal kedaluwarsa. |
| `batchCodes` | String nomor batch (`"0001"`) | `integer` (`qty`) | `{"0001": 20}` -> `{"0001": 10}` | Distribusi stok per nomor batch. |
| `qtysum` | *(scalar)* | `integer` | `20` -> `10` | Total agregat kuantitas dalam satuan dasar (`Strip`). |

### 2.2 Perbandingan dengan `//master/product/current-stock` (`[17]`) — Observasi
Karena `stock` di `all-current-stock` hanya menyimpan proyeksi marjinal per dimensi (bukan irisan antar-dimensi), untuk mengetahui rincian kombinasi lot/batch spesifik (`warehouseId` + `batchCode` + `expireDate` + `supplierId` + `value`), backend menyediakan endpoint `//master/product/current-stock` (`[17]`):
- **Request (`[17]`):** `{"expDateStartAt": "2026-11-27", "expDateEndAt": "2027-03-31", "size": 10000}`
- **Response (`[17]`):**
  ```json
  {
    "totalValue": 1,
    "hits": [
      {
        "apotekId": "qweqwr",
        "productId": "-P7SF_-VL0iZtUV4w84Y",
        "ownerId": "-",
        "warehouseId": "-Lux4OGzlSaofe1sAEt2",
        "supplierId": "-P7SLyY_HO4s1ojoiXbk",
        "suppliedAt": 1795789933000,
        "batchCode": "0001",
        "expireDate": "2026-11-27",
        "qtysum": 10,
        "value": 1000
      }
    ]
  }
  ```

### 2.3 Status `priceBuyHistory` — Observasi Jujur (Masih Unknown)
- Di dalam `04-penjualan-pos.har`, **tidak terdapat** panggilan ke `//master/product/get-all-paged`.
- Baik `//master/product/all-current-stock` (`[4]`, `[14]`) maupun `//master/product/current-stock` (`[17]`) tidak menyertakan field `priceBuyHistory`.
- Oleh karena itu, skema isi array `priceBuyHistory[]` **masih berstatus UNKNOWN** dan membutuhkan capture HAR yang memanggil `//master/product/get-all-paged` setelah transaksi pembelian.

---

## 3. Skema JSON Transaksi Penjualan (`POST //actions/selling/create` — Ordinal `[12]`)

### 3.1 Response (`111 B`, `200 OK`)
```json
{
  "message": "thank you",
  "sysInvoiceCode": "SIN-261127-001",
  "accessCode": "5462",
  "actionId": "-P7SVKgNEBK9tcv518Sk"
}
```
- **Observasi:** Server menghasilkan nomor struk/faktur penjualan `sysInvoiceCode` (`"SIN-261127-001"`), PIN/kode akses struk 4 digit `accessCode` (`"5462"`), dan `actionId`.

---

### 3.2 Skema Header Request (`data.*` — 41 Field)

| Kategori | Field | Tipe JSON | Nilai Teramati | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| **Identitas & Waktu** | `userCreatedAt` | `integer` | `1795791345893` | Epoch ms waktu transaksi kasir (`2026-11-27T14:55:45.893Z`). |
| | `sessionId` | `string` | `"B261127-01"` | ID shift/sesi kasir aktif. |
| | `ignoreClosedSessionId` | `boolean` | `false` | Flag bypass validasi sesi kasir tertutup. |
| | `invoiceCode` | `null` | `null` | Nomor invoice manual (null bila auto-generate `sysInvoiceCode`). |
| | `extInvoiceCode` | `string` | `""` | Nomor invoice eksternal. |
| | `saleOrderId`, `saleOrderCode` | `null` | `null` | Referensi Sales Order jika berasal dari SO. |
| | `actionDraftId` | `null` | `null` | ID draft transaksi jika dilanjutkan dari draft. |
| | `accessCode` | `null` | `null` | Di-generate server pada response (`"5462"`). |
| **Lokasi & Pihak Terkait** | `warehouse` | `object` | `{"key": "-Lux4OGzlSaofe1sAEt2", "name": "Gudang Utama"}` | Gudang asal barang keluar. |
| | `customer` | `object` | `{}` | Objek pelanggan (kosong untuk penjualan umum/walk-in). |
| | `memberId` | `string` | `""` | ID member pelanggan. |
| | `physician` | `object` | `{}` | Objek dokter (kosong untuk transaksi non-resep). |
| | `salesPerson` | `null` | `null` | Petugas sales. |
| | `salesChannel` | `null` | `null` | Kanal penjualan (mis. online/marketplace). |
| **Klinik / RME** | `visitorRegistrationId`, `visitorJourneyId`, `examinationRecordId` | `null` | `null` | Relasi modul registrasi pasien/rekam medis klinik. |
| **Keranjang Item** | `products` | `array<object>` | 1 item *(lihat §3.3)* | Daftar item produk yang dibeli. |
| | `prescriptions` | `array` | `[]` | Daftar item racikan/resep. |
| | `bundles` | `array` | `[]` | Daftar item paket/bundling. |
| **Biaya, Diskon & Pajak** | `priceDiscount` | `number` | `0` | Diskon tingkat transaksi/faktur. |
| | `priceDiscountPoint` | `number` | `0` | Potongan dari penukaran poin member. |
| | `redeemCode`, `outletDiscountId` | `null` | `null` | Kode promo/voucher & ID promo outlet. |
| | `additionalCost` | `number` | `0` | Biaya tambahan. |
| | `roundingCost` | `number` | `0` | Nilai pembulatan. |
| | `priceShipping` | `number` | `0` | Ongkos kirim. |
| | `priceEmbalase` | `number` | `0` | Biaya embalase/kemasan. |
| | `priceService` | `number` | `0` | Biaya jasa/racik. |
| | `taxes` | `array` | `[]` | Ringkasan pajak tingkat transaksi. |
| | `taxTypeForView` | `null` | `null` | Preferensi tampilan pajak. |
| | `enablePKPCalculation` | `boolean` | `false` | Flag kalkulasi PKP. |
| | `grandTotal` | `number` | `15000` | Total tagihan akhir yang harus dibayar. |
| **Pembayaran & Kembalian** | `payments` | `array<object>` | 2 entri *(lihat §3.4)* | Rincian alokasi metode pembayaran. |
| | `totalPayment` | `number` | `15000` | Total nominal uang yang dibayarkan pelanggan. |
| | `change` | `number` | `0` | **Kembalian:** `totalPayment - grandTotal` (`15000 - 15000 = 0`). |
| | `qrisId` | `null` | `null` | Referensi ID transaksi QRIS jika bayar via QRIS. |
| **Kontrol & Lainnya** | `ignoreMinimumEDWarning` | `boolean` | `false` | Flag abaikan peringatan barang mendekati ED (`2026-11-27` = hari transaksi!). |
| | `canSendWhatsapp` | `boolean` | `false` | Flag pengiriman struk WhatsApp. |
| | `notes` | `string` | `""` | Catatan transaksi. |

---

### 3.3 Skema Detail Item Keranjang (`products[]` — 15 Field)

```json
{
  "notes": "",
  "subtotalDiscount": 0,
  "priceDiscountPerPackage": 0,
  "priceDiscount": 0,
  "subtotal": 15000,
  "priceSellPerPackage": 1500,
  "priceSellOption": {
    "unitLabel": "",
    "value": 1500,
    "minQty": 10,
    "membershipCode": "",
    "label": "Otomatis (grosir)",
    "notes": ""
  },
  "priceSell": 1500,
  "qty": 10,
  "packagingUnit": {
    "divisor": 1,
    "dividend": 1,
    "label": "Strip",
    "key": "key_strip"
  },
  "name": "paracetamol",
  "key": "-P7SF_-VL0iZtUV4w84Y",
  "taxId": null,
  "taxValue": null,
  "taxPercentage": null
}
```

| Field | Tipe JSON | Nilai Teramati | Penjelasan, Relasi & Derivasi |
| :--- | :--- | :--- | :--- |
| `key` | `string` | `"-P7SF_-VL0iZtUV4w84Y"` | Relasi ke `Product.key` (`01-master-produk.md`). |
| `name` | `string` | `"paracetamol"` | Nama produk. |
| `qty` | `number` | `10` | Kuantitas terjual dalam `packagingUnit`. |
| `packagingUnit` | `object` | `{key:"key_strip", label:"Strip", dividend:1, divisor:1}` | Satuan jual (`Strip`, `1/1`). |
| `priceSell` | `number` | `1500` | Harga jual per satuan dasar (`Strip`). |
| `priceSellPerPackage` | `number` | `1500` | Harga jual per satuan `packagingUnit` (`Strip`). Pada satuan lebih besar (mis. `Box`), bernilai `priceSell * (dividend / divisor)` (*inferensi*). |
| `priceSellOption` | `object` | `{value: 1500, minQty: 10, label: "Otomatis (grosir)", ...}` | **Derivasi Lintas-Dokumen:** Diambil otomatis dari `Product.priceSells[1]` yang diset pada `03-pembelian-stok.har` `[26]` (`minQty: 10, value: 1500`). Karena `qty >= 10`, UI kasir memilih tier grosir Rp 1.500 daripada harga dasar Rp 2.500. |
| `priceDiscount` | `number` | `0` | Diskon harga satuan dasar. |
| `priceDiscountPerPackage` | `number` | `0` | Diskon harga per kemasan jual. |
| `subtotalDiscount` | `number` | `0` | Total diskon baris item. |
| `subtotal` | `number` | `15000` | **Derivasi:** `qty * priceSellPerPackage - subtotalDiscount = 10 * 1500 - 0 = 15000`. |
| `taxId`, `taxValue`, `taxPercentage` | `null` | `null` | Pajak item (kosong pada transaksi ini meski master produk bertax `"ppn"`). |
| `notes` | `string` | `""` | Catatan per item. |

#### Temuan Kritis Terkait HPP/COGS & Pemilihan Batch / FEFO (Observasi)
1. **Tidak Ada Field HPP (`cogsValue`) di Request `selling/create`:** Klien POS tidak mengirim nilai HPP maupun harga modal ke server.
2. **Tidak Ada Field `batchCode` / `expireDate` di Request `selling/create`:** Klien POS juga tidak menentukan batch mana yang dipotong di payload keranjang (meski ada `ignoreMinimumEDWarning: false`).
3. **Inferensi Arsitektural:** Alokasi batch keluar (mis. algoritma **FEFO** berdasarkan `expireDate` terawal) dan penentuan HPP (`cogsValue` / FIFO-FEFO-average dari stok lot `value: 1000`) dijalankan **sepenuhnya di sisi backend** saat `//actions/selling/create` diproses. Apakah ada mode pilih-batch manual di UI kasir yang menambahkan field ke `products[]` belum teramati (**unknown**).

---

### 3.4 Skema Metode Pembayaran (`payments[]` — 2 Entri Teramati)

| Indeks | `channelId` | `label` | `amount` | `type` | `paymentDueDate` | Keterangan |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- |
| `[0]` | `"pettycash"` | `"Uang Tunai"` | `15000` | `null` | *(tidak ada)* | Pembayaran tunai di laci kasir (`pettycash`). |
| `[1]` | `"credit"` | `"Kredit"` | `0` | `null` | `1795791099936` | Slot pembayaran kredit/piutang (tetap dikirim dengan `amount: 0` dan `paymentDueDate` default `2026-11-27T14:51:39.936Z`). |

- **Observasi:** Strukturnya mendukung **split payment** melalui array `payments[]`, dan slot `"credit"` tetap ikut terkirim bernilai `0` walau dibayar penuh tunai.

---

## 4. Jurnal Akuntansi (`ledgers`) & Mutasi Stok Keluar (`inventories`)

### 4.1 Cakupan Bukti pada `04-penjualan-pos.har` (Observasi Jujur)
- Endpoint `//actions/selling/create` (`[12]`) hanya mengembalikan 4 field ringkas (`message`, `sysInvoiceCode`, `accessCode`, `actionId`) tanpa menyertakan dokumen transaksi lengkap.
- Di dalam `04-penjualan-pos.har`, **tidak terdapat** panggilan ke `//actions/selling/search` (atau endpoint read detail penjualan) setelah `[12]`, berbeda dengan `03-pembelian-stok.har` yang memanggil `//actions/purchasing/search` di `[36]`.
- Oleh karena itu, skema lengkap entri **`ledgers[]`** (akun kas/penjualan/HPP/persediaan) dan objek detail **`inventories[]`** yang tersimpan pada dokumen penjualan `-P7SVKgNEBK9tcv518Sk` **belum dapat diobservasi langsung** dari HAR ini dan berstatus **UNKNOWN**.

### 4.2 Bukti Tidak Langsung Mutasi Stok Keluar (Observasi & Derivasi)
Meskipun record `inventories[]` pada dokumen penjualan tidak terlihat di HAR ini, efek mutasi stok keluar **terbukti nyata terjadi di backend** melalui dua endpoint stok sesudah `[12]`:
1. **`all-current-stock` (`[14]`):** Stok `paracetamol` (`-P7SF_-VL0iZtUV4w84Y`) turun tepat `-10` Strip:
   - `qtysum`: `20 -> 10`
   - `values["1000"]`: `20 -> 10`
   - `warehouseIds["-Lux4OGzlSaofe1sAEt2"]`: `20 -> 10`
   - `ownerIds["-"]`: `20 -> 10`
   - `expireDates["2026-11-27"]`: `20 -> 10`
   - `batchCodes["0001"]`: `20 -> 10`
2. **`current-stock` (`[17]`):** Lot batch `"0001"` (`expireDate: "2026-11-27"`, `value: 1000`, `supplierId: "-P7SLyY_HO4s1ojoiXbk"`) berkurang dari `20` menjadi `qtysum: 10`.

---

## 5. Daftar Unknowns (Untuk Capture HAR Lanjutan)

1. **Dokumen Penjualan Lengkap (`//actions/selling/search`):** Diperlukan capture yang membuka riwayat/daftar transaksi penjualan setelah `selling/create` agar struktur eksak **`ledgers[]`** (mis. `asset/cash/...`, `revenue/sales/...`, `expense/cogs/...`, `asset/inventory/warehouse/...`), **`inventories[]`** (tanda negatif `qty: -10` atau positif dengan `actionType: "selling"`), serta `validatedInput` dapat diobservasi langsung.
2. **Isi `product.priceBuyHistory[]`:** Diperlukan capture yang memanggil `//master/product/get-all-paged` pasca-pembelian.
3. **Skenario Multi-Batch / FEFO & Diskon / Pajak POS:** Capture penjualan ketika satu produk memiliki >=2 batch dengan `expireDate` & `value` berbeda, transaksi dengan diskon, pajak PPN aktif (`taxId != null`), serta kembalian (`change > 0`) atau metode bayar non-tunai (`QRIS`, `Transfer`, `Kredit > 0`).
