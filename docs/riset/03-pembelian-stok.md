# Hasil Riset Reverse Engineering: Pembelian & Pembaruan Stok (`03-pembelian-stok.har`)

Analisis ini disusun mengikuti metodologi **REA (Reverse Engineer Anything)**: membedakan secara tegas antara **Observasi**, **Derivasi**, **Inferensi**, dan **Unknowns**, serta merujuk lintas-entitas ke [01-master-produk.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/01-master-produk.md) dan [02-kontak-supplier.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/02-kontak-supplier.md).

> **Catatan Metodologi & Provenance Alat:**
> - **Target Capture:** `artifacts/03-pembelian-stok.har`
> - **Format / Producer:** `HAR 1.2` (`WebInspector` `537.36`), total `38` entri (ordinal berbasis nol `0`–`37`).
> - **SHA-256 File:** `aa66dab06411d62e213d467fcfd17ed00b17faab95b1431d37f9d4769d388bf7`
> - **Eksekusi REA CLI:** `scripts/rea.mjs` (`rea inspect-web-network-capture`) tidak dapat dijalankan pada host ini karena runtime Node (`v22.20.0` / `v22.16.0`) berada di bawah batas minimum REA (`>=22.23.4`, `>=24.22.1`, atau `>=26.12.1`) serta `dist/` dan `node_modules/` belum terpasang. Pembongkaran dilakukan secara offline via `python3` (`json`) tanpa request jaringan dan dengan redaksi kredensial transport (`temp1`).

---

## 1. Ruang Lingkup & Kronologi Alur API

### 1.1 Entri yang Diabaikan (Sesuai Tugas)
- **`/auth/session/check-status`**: `[1]`, `[2]`, `[6]`, `[7]`, `[13]`, `[14]`, `[16]`, `[17]`, `[19]`, `[20]`, `[22]`, `[24]`, `[25]`.
- **Tracker / Telemetry (`ingest.sleekplan.com`)**: `[0]`, `[5]`, `[12]`, `[15]`, `[18]`, `[21]`, `[23]`.
- **CORS Preflight (`OPTIONS 204`)**: `[4]`, `[9]`, `[11]`, `[27]`, `[29]`, `[31]`, `[35]`, `[37]`.

### 1.2 Kronologi Endpoint Fokus (`POST 200 OK`)

Urutan waktu (*timeline*) dalam HAR ini sangat krusial untuk memahami status stok yang teramati:

| Ordinal | Waktu (UTC) | Endpoint | Ukuran (Req / Res) | Peran dalam Alur |
| :--- | :--- | :--- | :--- | :--- |
| `[3]`, `[10]` | `14:32:14Z` | `/master/tax/search` *(single slash)* | `0 B` / `867 B` | Memuat master pajak (`ppn` 11%, `none` 0%) & path akun akuntansi |
| `[8]` | `14:33:22Z` | `//actions/purchasing/search` | `66 B` / `190 B` | Cek duplikasi `invoiceCode: "123456"` sebelum input faktur (`totalValue: 0`) |
| `[26]` | `14:38:24Z` | `//master/product/update` | `1583 B` / `1621 B` | Menambah satuan kedua (`Box`, `dividend: 10`) & ubah `priceSells[1]` pada `paracetamol` |
| `[28]`, `[32]` | `14:38:26Z`, `14:38:29Z` | `//master/product/get-all-paged` | `53 B` / `1417 B` | Refresh daftar produk **sebelum** pembelian dibuat (`stock.qtysum` masih `0`) |
| `[30]`, `[33]` | `14:38:29Z`, `14:38:32Z` | `//master/product/current-stock` | `72 B` / `26 B` | Cek stok/ED berjalan **sebelum** pembelian dibuat (`hits: []`, `totalValue: 0`) |
| `[34]` | `14:39:15.340Z` | `//actions/purchasing/create2` | `1766 B` / `57 B` | **Transaksi utama:** membuat faktur pembelian (`2 Box` `paracetamol` dari `AFI Farma`) |
| `[36]` | `14:39:19.766Z` | `//actions/purchasing/search` | `83 B` / `2890 B` | Mengambil dokumen faktur baru beserta `validatedInput`, `ledgers[]`, dan `inventories[]` |

> **Observasi Penting:** Di dalam `03-pembelian-stok.har`, **tidak ada** pemanggilan `//master/product/get-all-paged` maupun `//master/product/current-stock` **setelah** `[34]` (`purchasing/create2`). Pembaruan stok hasil pembelian teramati secara langsung pada `inventories[]` di response `[36]`, bukan pada `product.stock` di `[28]`/`[32]` (lihat detail di §4).

---

## 2. Pembaruan Master Produk Terkait Pembelian (`[26]`, `[3]`)

### 2.1 Master Pajak (`/master/tax/search` — Ordinal `[3]`, `[10]`)
- **Request:** Body kosong (`0 B`).
- **Response:** `{"message": "thank you", "result": [ ...2 items... ]}`
  - Item `ppn`: `taxId: "ppn"`, `label: "PPN"`, `percentage: "11"` *(string)*, `alternativePercentage: [{notes: "berlaku hingga 1 januari 2025", percentage: 11}, {notes: "berlaku dari 1 januari 2025", percentage: 12}]`, `accountPathForSales` & `accountPathForPurchase: "liability/smooth-liability/tax-payable/tax-payable-ppn"`.
  - Item `none`: `taxId: "none"`, `label: "Tanpa Pajak"`, `percentage: "0"`.

### 2.2 Penambahan Satuan Pembelian (`//master/product/update` — Ordinal `[26]`)
- **Request:** `{ "data": { ...35 fields produk... }, "triggerLastPriceSellUpdate": false, "productId": "-P7SF_-VL0iZtUV4w84Y", "ignoreBarcodeDuplicatedWarning": false }`.
  - Menambahkan elemen ke-2 pada `packagingUnits`:
    ```json
    {
      "key": "key_box",
      "label": "Box",
      "isDefault": false,
      "dividend": 10,
      "divisor": 1
    }
    ```
  - Mengubah `priceSells[1]` menjadi `minQty: 10`, `value: 1500` dan `salesCommisionValue: 0`.
- **Response:** Mengembalikan `message`, `productId`, `productData` (dengan `lastPriceSellUpdatedAt: 1795790305490`, `updatedAt: 1795790305493`), `oldProductData`, serta `diff` berformat `jsondiffpatch` (`"_t": "a"`).

---

## 3. Skema JSON Pembelian (`//actions/purchasing/create2` & `//actions/purchasing/search`)

### 3.1 Kontrak Endpoint Pencarian & Pembuatan
1. **`POST //actions/purchasing/search` (Cek Duplikasi `[8]`):**
   - Request: `{"startAt": 1793111602039, "invoiceCode": "123456", "size": 1, "from": 0}` (`startAt` berjarak ~30 hari sebelum waktu cek: `2026-10-27T14:33:22Z`).
   - Response: `{"totalValue": 0, "hits": [], "aggregations": {"statPriceTotal": {...}, "voided": {...}}}`.
2. **`POST //actions/purchasing/create2` (`[34]`):**
   - Request: `{"data": { ...35 fields... }}`
   - Response (`57 B`): `{"message": "thank you", "actionId": "-P7SRZ19K-e0ipx1HiQr"}`
3. **`POST //actions/purchasing/search` (Daftar Faktur `[36]`):**
   - Request: `{"startAt": 1795107600000, "endAt": 1795798799999, "paymentMethods": ["Tunai", "Kredit"]}` (rentang `2026-11-20 00:00:00 WIB` s.d. `2026-11-27 23:59:59.999 WIB`).
   - Response: `{"totalValue": 1, "hits": [ <DokumenActionPembelian> ], "aggregations": {...}}`.

---

### 3.2 Skema Dokumen Pembelian di `purchasing/search` (`hits[0]` — Ordinal `[36]`)

| Field | Tipe JSON | Nilai Teramati | Keterangan |
| :--- | :--- | :--- | :--- |
| `actionId` | `string` | `"-P7SRZ19K-e0ipx1HiQr"` | Primary key transaksi (push ID 20 karakter). |
| `actionType` | `string` | `"purchasing"` | Jenis aksi transaksi. |
| `apotekEn` | `string` | `"et9"` | Kode singkat/enkripsi tenant internal *(observasi; mekanisme derivasi **unknown**)*. |
| `warehouseId` | `string` | `"-Lux4OGzlSaofe1sAEt2"` | ID gudang tujuan penerimaan barang. |
| `actionNotes` | `string` | `"Faktur Pembelian dari AFI Farma dengan kode faktur: 123456"` | Ringkasan deskripsi faktur yang digenerate backend. |
| `sysInvoiceCode` | `string` | `"123456"` | Nomor faktur sistem (sama dengan `invoiceCode`). |
| `notes` | `string` | `""` | Catatan transaksi. |
| `userCreatedAt` | `integer` | `1795789933000` | Epoch ms waktu penerimaan/input (`suppliedAt`: `2026-11-27T14:32:13Z`). |
| `serverCreatedAt` | `integer` | `1795790358150` | Epoch ms waktu pencatatan server (`2026-11-27T14:39:18.150Z`). |
| `createdBy` | `string` | `"6elOszthS0QuPORqkSioDnK4VED2"` | UID user pembuat. |
| `createdByData` | `object` | `{isCustomUser, name, sessionId, uid, username}` | Snapshot profil user & sesi kasir/shift (`sessionId: "B261127-01"`). |
| `voidedBy`, `voidedByData`, `voidedNotes`, `serverVoidedAt` | `null` | `null` | Metadata pembatalan/void jika faktur dibatalkan. |
| `isRollback` | `boolean` | `false` | Penanda status rollback. |
| `version` | `string` | `"2.0"` | Versi skema action (`create2`). |
| `validatedInput` | `object` | Lihat §3.3 | Input faktur yang telah divalidasi & dibersihkan server. |
| `mutableData` | `null` | `null` | Data tambahan yang dapat diubah pasca-buat *(isi non-null **unknown**)*. |
| `ledgers` | `array<object>` | 2 entri | Entri jurnal akuntansi double-entry (lihat §3.5). |
| `inventories` | `array<object>` | 1 entri | Entri mutasi stok masuk ke gudang (lihat §4.2). |
| `closedAt` | `null` | `null` | Timestamp penutupan/pelunasan atau tutup buku *(unknown)*. |

---

### 3.3 Skema Header Faktur Pembelian (`create2` `data.*` & `search` `validatedInput.*`)

| Field | Tipe JSON | Di `create2` Req | Di `search` `validatedInput` | Nilai Teramati | Keterangan |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `invoiceCode` | `string` | Ya | Ya | `"123456"` | Nomor faktur dari supplier. |
| `extInvoiceCode` | `null` | Ya | - | `null` | Nomor faktur eksternal tambahan (dipangkas saat `null`). |
| `poCode` | `string` | Ya | Ya | `"apt.sa/001/27112026"` | Nomor Purchase Order (SP/PO). |
| `purchaseOrderId` | `null` | Ya | - | `null` | ID dokumen PO jika dibuat dari modul PO. |
| `invoiceDate` | `integer` | Ya | Ya | `1795712400000` | Epoch ms tanggal faktur (`2026-11-27 00:00:00 WIB`). |
| `suppliedAt` | `integer` | Ya | Ya | `1795789933000` | Epoch ms waktu barang diterima/disuplai. |
| `paymentMethod` | `string` | Ya | Ya | `"Kredit"` | Metode bayar (`"Tunai"` atau `"Kredit"`). |
| `paymentDayTerm` | `integer` | Ya | Ya | `30` | Termin kredit (hari), cocok dengan `creditPaymentDueInDays: 30` pada supplier (`02-kontak-supplier.md`). |
| `paymentDueDate` | `integer` | Ya | Ya | `1798304400000` | **Derivasi:** `1798304400000 - 1795712400000 = 2.592.000.000 ms` = tepat **30 hari** (`2026-12-27 00:00:00 WIB`). |
| `cashAccountPath` | `null` | Ya | - | `null` | Path akun kas jika `paymentMethod: "Tunai"`. |
| `supplier` | `object` | Ya *(5 field)* | Ya *(2 field)* | `{"key": "-P7SLyY_HO4s1ojoiXbk", "name": "AFI Farma"}` | Relasi ke `Supplier` (`02-kontak-supplier.md`). Request juga menyertakan `scannedName`, `matchScore`, `predictedName` (`null`), yang dipangkas di `validatedInput`. |
| `warehouse` | `object` | Ya | Ya | `{"key": "-Lux4OGzlSaofe1sAEt2", "name": "Gudang Utama"}` | Gudang penerima barang. |
| `products` | `array<object>` | Ya | Ya | Lihat §3.4 | Daftar item barang pada faktur. |
| `taxType` | `string` | Ya | Ya | `"TaxIncluded"` | Mode pajak faktur (harga beli sudah termasuk pajak). |
| `enablePKPCalculation` | `boolean` | Ya | Ya | `false` | Flag kalkulasi khusus PKP. |
| `taxes` | `array<object>` | Ya | Ya | 1 item `ppn` | Ringkasan pajak agregat faktur (lihat §3.4.1). |
| `discountType` | `string` | Ya | Ya | `"%"` | Tipe diskon level faktur. |
| `discountPercentage` | `number` | Ya | Ya | `0` | Persentase diskon faktur. |
| `discountValue` | `number` | Ya | Ya | `0` | Nominal diskon faktur. |
| `discountAccountPath` | `null` | Ya | - | `null` | Path akun potongan pembelian. |
| `additionalCostValue` | `number` | Ya | Ya | `0` | Biaya tambahan (mis. ongkir/materai). |
| `cashbackValue` | `number` | Ya | Ya | `0` | Nominal cashback. |
| `productTotalValue` | `number` | Ya | Ya | `20000` | Total nilai seluruh baris produk. |
| `grandTotal` | `number` | Ya | Ya | `20000` | Total akhir tagihan faktur. |
| `isPartiallyReceived` | `boolean` | Ya | Ya | `false` | Penanda penerimaan parsial terhadap PO. |
| `sessionId` | `string` | Ya | Ya | `"B261127-01"` | ID shift/sesi kasir aktif. |
| `ignoreClosedSessionId` | `boolean` | Ya | Ya | `false` | Flag bypass validasi sesi tertutup. |
| `invoiceImagesSrc` | `array` | Ya | Ya | `[]` | Daftar URL/path foto lampiran faktur. |
| `invoiceImageSrc` | `null` | Ya | - | `null` | URL gambar faktur tunggal (deprecated/legacy, dipangkas saat `null`). |
| `notes` | `string` | Ya | Ya | `""` | Catatan faktur. |
| `scannedData` | `object` | Ya | Ya | `{"mappedSupplierName": null, "products": []}` | Data hasil OCR/scan faktur. |
| `updateAliasScannedData` | `boolean` | Ya | Ya | `false` | Flag update alias pemetaan hasil scan. |
| `actionDraftId` | `null` | Ya | - | `null` | ID draft apabila disimpan dari draft. |

---

### 3.4 Skema Detail Item Produk (`products[]`) — Observasi & Derivasi Kalkulasi

Pada `create2` (`[34]`) objek item memiliki **20 field**; di `validatedInput.products[]` (`[36]`), 4 field khusus PO/penerimaan parsial (`packagingUnitPurchaseOrder`, `receivedQty`, `qtyShouldReceive`) tidak disertakan sehingga tersisa **17 field**:

| Field | Tipe JSON | Di `create2` | Di `search` | Nilai Teramati | Penjelasan & Relasi |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `key` | `string` | Ya | Ya | `"-P7SF_-VL0iZtUV4w84Y"` | Relasi ke `Product.key` / `productId` (`01-master-produk.md`). |
| `name` | `string` | Ya | Ya | `"paracetamol"` | Nama produk. |
| `qty` | `number` | Ya | Ya | `2` | Kuantitas pembelian dalam satuan `packagingUnit` (`2 Box`). |
| `packagingUnit` | `object` | Ya | Ya | `{"key":"key_box","label":"Box","dividend":10,"divisor":1}` | Satuan transaksi pembelian (`1 Box = 10 Strip`). |
| `basePackagingUnit` | `object` | Ya | Ya | `{"key":"key_strip","label":"Strip","dividend":1,"divisor":1}` | Satuan dasar produk (`isDefault: true`). |
| `packagingUnitPurchaseOrder` | `object` | Ya | - | `{"key":"key_strip","label":"Strip","dividend":1,"divisor":1}` | Satuan pada dokumen PO acuan. |
| `receivedQty` | `number` | Ya | - | `0` | Kuantitas yang sudah diterima sebelumnya (untuk PO parsial). |
| `qtyShouldReceive` | `number` | Ya | - | `0` | Sisa kuantitas yang harus diterima dari PO. |
| `baseValue` | `number` | Ya | Ya | `10000` | Harga beli satuan (HNA per `packagingUnit` `Box` = Rp 10.000). |
| `cogsValue` | `number` | Ya | Ya | `1000` | **Derivasi:** HPP/harga beli per satuan dasar (`basePackagingUnit` `Strip`): `baseValue / (dividend / divisor) = 10000 / 10 = 1000`. |
| `discountType` | `string` | Ya | Ya | `"%"` | Tipe diskon baris item. |
| `discountPercentage` | `number` | Ya | Ya | `0` | Persentase diskon item. |
| `discountValue` | `number` | Ya | Ya | `0` | Nominal diskon item. |
| `taxId` | `string` | Ya | Ya | `"ppn"` | Mengacu ke `/master/tax/search`. |
| `taxPercentage` | `number` | Ya | Ya | `11` | Tarif PPN (%). |
| `taxValue` | `number` | Ya | Ya | `990.990990990991` | **Derivasi Penting:** Nilai ini sama dengan **`10000 - (10000 / 1.11)`**, yakni **PPN per 1 unit pembelian (`baseValue`)**, BUKAN total PPN baris (`2 * 990.990990990991 = 1981.981981981982`). |
| `subtotalValue` | `number` | Ya | Ya | `20000` | **Derivasi:** `qty * baseValue = 2 * 10000 = 20000` (karena `TaxIncluded` dan diskon `0`). |
| `batchCode` | `string` | Ya | Ya | `"0001"` | Nomor batch/lot obat. |
| `expireDate` | `string` | Ya | Ya | `"2026-11-27"` | Tanggal kedaluwarsa format `YYYY-MM-DD`. |

#### 3.4.1 Skema Objek `taxes[]` pada Header Faktur
```json
{
  "taxId": "ppn",
  "label": "PPN",
  "percentage": 11,
  "accountPath": "liability/smooth-liability/tax-payable/tax-payable-ppn",
  "dppValueFromProduct": 18018.018018018018,
  "taxValueFromProduct": 1981.981981981982,
  "dppValue": 18018.018018018018,
  "taxValue": 1981.981981981982
}
```
- **Derivasi:** `dppValue = 20000 / 1.11 = 18018.018018018018` dan `taxValue = 20000 - dppValue = 1981.981981981982` (`= 2 * products[0].taxValue`). Adanya pasangan `*FromProduct` vs `dppValue`/`taxValue` mengindikasikan pembedaan antara pajak dari item dan pajak setelah diskon/biaya di tingkat faktur (*inferensi*).

### 3.5 Skema Jurnal Akuntansi (`ledgers[]` pada `[36]`)
Backend otomatis membukukan 2 baris ledger pada `purchasing/create2`:
1. Hutang Usaha Supplier: `accountPath: "liability/payableAccount/suppliers/-P7SLyY_HO4s1ojoiXbk/-P7SRZ1D0hL28o-I30hq"`, `value: 20000`, `ownerId: "-"`, `notes: "-"`, `userCreatedAt: 1795789933000`.
2. Persediaan Gudang: `accountPath: "asset/inventory/warehouse/-Lux4OGzlSaofe1sAEt2"`, `value: 20000`, `ownerId: "-"`, `notes: "-"`, `userCreatedAt: 1795789933000`.

---

## 4. Struktur `stock` dan `priceBuyHistory` Pasca Stok Masuk

### 4.1 Apa yang Teramati di `//master/product/get-all-paged` (`[28]` & `[32]`) — Observasi Jujur

Pada HAR `03-pembelian-stok.har`, seluruh panggilan `//master/product/get-all-paged` (`[28]` pada `14:38:26Z` dan `[32]` pada `14:38:29Z`) dan `//master/product/current-stock` (`[30]`, `[33]`) dieksekusi **sebelum** transaksi pembelian `//actions/purchasing/create2` (`[34]` pada `14:39:15.340Z`). Tidak ada panggilan `get-all-paged` atau `current-stock` **setelah** `[34]`.

Akibatnya, pada `get-all-paged` (`[28]` & `[32]`):
- `stock` masih dalam kondisi kosong sebelum faktur dibuat:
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
- `priceBuyHistory` masih berupa array kosong: `"priceBuyHistory": []`.

### 4.2 Bukti Aktual Mutasi Stok Masuk pada `inventories[]` (`[36]`) — Observasi

Walaupun snapshot `product.stock` pasca-pembelian tidak tercakup di HAR ini, dokumen pembelian pada `//actions/purchasing/search` (`[36]`) memperlihatkan secara eksplisit catatan mutasi inventori hasil proses `create2`:

```json
"inventories": [
  {
    "productId": "-P7SF_-VL0iZtUV4w84Y",
    "key": "1",
    "supplierId": "-P7SLyY_HO4s1ojoiXbk",
    "ownerId": "-",
    "notes": "Penerimaan 2026-11-27 (-) ke Gudang Utama",
    "batchCode": "0001",
    "warehouseId": "-Lux4OGzlSaofe1sAEt2",
    "expireDate": "2026-11-27",
    "suppliedAt": 1795789933000,
    "value": 1000,
    "qty": 20
  }
]
```

**Derivasi langsung dari `inventories[0]`:**
1. **Konversi Kuantitas ke Satuan Dasar:** Pembelian `qty: 2` dalam satuan `Box` (`dividend: 10, divisor: 1`) dikonversi oleh backend menjadi `qty: 20` dalam satuan dasar `Strip` (`2 * 10 / 1 = 20`).
2. **Harga Pokok per Satuan Dasar:** `value: 1000` (identik dengan `cogsValue: 1000` di `products[0]`, yakni `Rp 10.000 / 10 = Rp 1.000` per `Strip`).
3. **Bucket Key `"1"` & `ownerId: "-"`:** Entri inventori pertama memiliki `key: "1"` (string numerik berurutan) dan `ownerId: "-"` sebagai sentinel ketika tidak ada owner khusus.

### 4.3 Pemetaan Relasi `inventories[0]` ke Struktur `product.stock` & `priceBuyHistory` (Inferensi & Unknowns)

Berdasarkan kesesuaian 1-ke-1 nama dan tipe dimensi antara `inventories[0]` (`[36]`) dan kerangka `product.stock` (`[28]`/`[32]` dan `01-master-produk.md`), berikut proyeksinya:

| Field di `product.stock` | Sumber Korespondensi di `inventories[0]` | Proyeksi Isi *(Inferensi)* | Status Kepastian |
| :--- | :--- | :--- | :--- |
| `stock.values` | `key` (`"1"`) -> `qty` (`20`) | Kemungkinan `{"1": 20}` (atau keyed oleh gabungan/ID stok internal) | **Inferensi** (format key eksak pada dokumen produk belum terverifikasi pasca-`create2`) |
| `stock.warehouseIds` | `key` (`"1"`) -> `warehouseId` | `{"1": "-Lux4OGzlSaofe1sAEt2"}` | **Inferensi** |
| `stock.ownerIds` | `key` (`"1"`) -> `ownerId` | `{"1": "-"}` | **Inferensi** |
| `stock.expireDates` | `key` (`"1"`) -> `expireDate` | `{"1": "2026-11-27"}` *(atau timestamp epoch — belum terkonfirmasi)* | **Inferensi** (tipe string vs epoch ms pada `product.stock` belum teramati) |
| `stock.batchCodes` | `key` (`"1"`) -> `batchCode` | `{"1": "0001"}` | **Inferensi** |
| `stock.qtysum` | Total `inventories[].qty` | `20` (integer total satuan dasar) | **Derivasi / Inferensi Kuat** |
| `product.priceBuyHistory` | `suppliedAt`, `value`, `supplierId` | Riwayat harga beli terbaru dari pembelian (`cogsValue: 1000`) | **Unknown** (struktur objek elemen `priceBuyHistory[]` tidak terlihat di HAR ini) |

---

## 5. Daftar Unknowns (Untuk Capture HAR Lanjutan)

1. **Snapshot `product.stock` & `product.priceBuyHistory` Pasca-Pembelian:** Diperlukan capture HAR yang memanggil `//master/product/get-all-paged` dan `//master/product/current-stock` **setelah** `//actions/purchasing/create2` untuk memverifikasi secara empiris format key pada `stock.values`/`warehouseIds`/`ownerIds`/`expireDates`/`batchCodes`, tipe nilai `expireDates`, serta struktur elemen `priceBuyHistory[]` (dan apakah `priceBuyRef` di produk ikut berubah).
2. **Mode Pajak `TaxExcluded` / Non-PPN & Diskon Non-Nol:** Bagaimana perilaku `taxValue`, `dppValue`, `cogsValue`, dan `subtotalValue` saat `taxType` bukan `"TaxIncluded"` atau terdapat `discountPercentage > 0` / `additionalCostValue > 0`.
3. **Pembelian Tunai & Penerimaan Parsial PO:** Nilai `cashAccountPath` saat `paymentMethod: "Tunai"`, `purchaseOrderId`, `receivedQty`, dan `isPartiallyReceived: true`.
4. **Arti `apotekEn: "et9"` dan `closedAt`:** Aturan pembentukan `apotekEn` dan siklus pengisian `closedAt` pada dokumen pembelian.
