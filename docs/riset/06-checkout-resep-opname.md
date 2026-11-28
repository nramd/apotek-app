# Hasil Riset Reverse Engineering: Checkout Resep di Kasir & Pengurangan Stok Racikan (`06-checkout-resep-opname.har`)

Analisis ini disusun mengikuti metodologi **REA (Reverse Engineer Anything)** dengan membedakan secara tegas **Observasi**, **Derivasi**, **Inferensi**, dan **Unknowns**, serta merujuk pada [04-penjualan-pos.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/04-penjualan-pos.md) dan [05-pelayanan-resep.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/05-pelayanan-resep.md).

> **Catatan Metodologi & Provenance Alat:**
> - **Target Capture:** `artifacts/06-checkout-resep-opname.har` (`HAR 1.2`, `WebInspector 537.36`, `14` entri `0`–`13`).
> - **SHA-256 File:** `e568dd4fd60cbfca39eaefb9783fde4c189907c0f177c29c79ed5b9a393a493a`
> - **Eksekusi REA CLI:** `scripts/rea.mjs` tidak dapat dijalankan pada host ini karena Node terpasang (`v22.20.0` / `v22.16.0`) berada di bawah batas minimum REA (`>=22.23.4`, `>=24.22.1`, atau `>=26.12.1`) serta `dist/` dan `node_modules/` belum terpasang. Pembongkaran dilakukan secara offline menggunakan `python3` (`json`) tanpa request jaringan dan dengan redaksi header kredensial (`temp1`).
> - **Catatan Ruang Lingkup Nama File:** Meskipun nama file mencantumkan `opname`, seluruh `14` entri di dalam HAR ini hanya berisi alur **checkout/penebusan resep di kasir**; tidak terdapat endpoint *stock opname* di dalam capture ini (**observasi**).

---

## 1. Ruang Lingkup & Kronologi Endpoint Fokus

### 1.1 Entri yang Diabaikan
- **`/auth/session/check-status`**: `[0]`, `[1]`, `[12]`, `[13]`.
- **CORS Preflight (`OPTIONS 204`)**: `[3]`, `[5]`, `[7]`, `[9]`, `[11]`.

### 1.2 Alur Endpoint Fokus (`POST 200 OK`)

| Ordinal | Waktu (UTC) | Endpoint | Ukuran (Req / Res) | Peran dalam Alur Checkout Resep |
| :--- | :--- | :--- | :--- | :--- |
| `[2]` | `15:35:43.239Z` | `//master/prescription/search` | `133 B` / `2169 B` | Mengambil antrean resep berstatus `"open"` di kasir (`-P7SaTQCfy4H89fWR10j`) |
| `[4]` | `15:35:52.507Z` | `//master/product/all-current-stock` | `78 B` / `233 B` | Cek stok bahan racikan (`paracetamol`) sebelum checkout (`qtysum: 10`) |
| `[6]` | `15:36:33.950Z` | `//actions/selling/create` | `2668 B` / `111 B` | Menyimpan transaksi penebusan resep (`SIN-261127-002`, `grandTotal: 3500`, `priceEmbalase: 1000`) |
| `[8]` | `15:36:40.659Z` | `//master/product/all-current-stock` | `68 B` / `236 B` | Sinkronisasi delta stok pasca-checkout (`qtysum: 9`, turun `1 Strip`) |
| `[10]` | `15:36:41.341Z` | `//master/product/current-stock` | `72 B` / `265 B` | Konfirmasi stok per batch/ED pasca-checkout (`qtysum: 9`, batch `"0001"`) |

**Observasi Kueri Kasir pada `//master/prescription/search` (`[2]`):**
- Berbeda dari halaman `/rx-redemptions` (`05-pelayanan-resep.md`) yang memfilter `createdAtStartAt`/`createdAtEndAt` dan `["open", "closed"]`, dialog pemilihan resep di kasir mengirim:
  ```json
  {
    "updatedAtStartAt": 1793115343231,
    "updatedAtEndAt": 1795793743231,
    "handlingStatuses": ["open"],
    "sort": [{"updatedAt": {"order": "desc"}}]
  }
  ```
- **Derivasi Rentang Waktu:** `1795793743231 - 1793115343231 = 2.678.400.000 ms` = tepat **31 hari** mundur dari waktu saat kueri (`2026-10-27T15:35:43.231Z` s.d. `2026-11-27T15:35:43.231Z`).

---

## 2. Pemetaan `//actions/selling/create` dengan `prescriptions[]` (`[6]`)

### 2.1 Response Transaksi (`111 B`, `200 OK`)
```json
{
  "message": "thank you",
  "sysInvoiceCode": "SIN-261127-002",
  "accessCode": "7240",
  "actionId": "-P7SdfMFdzxJhMllvOhg"
}
```
- **Observasi:** Nomor faktur sistem bertambah urut per hari dari `SIN-261127-001` (`04-penjualan-pos.md`) menjadi `SIN-261127-002`.

### 2.2 Header Transaksi Penjualan (`data.*` — 41 Field)

Struktur root `data` identik (`41` field) dengan penjualan POS reguler di [04-penjualan-pos.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/04-penjualan-pos.md), dengan perbedaan pada nilai pengisian penebusan resep berikut:

| Field Header | Nilai di POS Reguler (`04`) | Nilai di Checkout Resep (`06` `[6]`) | Penjelasan |
| :--- | :--- | :--- | :--- |
| `products` | `[1 item]` | `[]` | Kosong karena item berasal dari resep di `prescriptions[]` *(bisa terisi bersamaan pada keranjang campuran — inferensi)*. |
| `prescriptions` | `[]` | `[1 objek resep]` | Memuat resep yang ditebus (lihat §2.3). |
| `priceEmbalase` | `0` | **`1000`** | **Observasi Kunci:** Biaya embalase Rp `1.000` yang diinput di kasir diletakkan pada **header transaksi**, sedangkan `prescriptions[0].priceEmbalase` tetap `0`. |
| `priceService` | `0` | **`0`** | Biaya jasa apoteker/racik di level header transaksi. |
| `grandTotal` | `15000` | **`3500`** | **Derivasi:** `prescriptions[0].grandTotal` (`2500`) + header `priceEmbalase` (`1000`) + header `priceService` (`0`) = `3500`. |
| `totalPayment` | `15000` | `3500` | Dibayar penuh melalui `payments[0]` (`channelId: "pettycash"`, `label: "Uang Tunai"`, `amount: 3500`); `change: 0`. |
| `physician` | `{}` | `{"key": "-P7Sa3ahaQofvkcpo9la", "name": "doni", "phone": "089999999999"}` | Ringkasan data dokter dari resep (`3` field; tanpa `sip`, `address`, `specialization` di level header). |
| `customer` | `{}` | `{"key": "-P7S_p6hufCzXqNw-CCX", "name": "dino", "phone": "", "membershipCode": ""}` | Ringkasan data pasien dari resep (`4` field; menyertakan `membershipCode`). |
| `userCreatedAt` | `1795791345893` | `1795793793825` | `2026-11-27T15:36:33.825Z`. |

---

### 2.3 Struktur Lengkap Objek `prescriptions[0]` (18 Field)

Dibandingkan objek `hits[0]` dari `//master/prescription/search` (`[2]`), klien POS memetakan data resep ke payload `selling/create.data.prescriptions[0]` dengan **18 field**:

```json
{
  "prescriptionId": "-P7SaTQCfy4H89fWR10j",
  "grandTotal": 2500,
  "notes": "",
  "priceShipping": 0,
  "priceEmbalase": 0,
  "priceService": 0,
  "priceDiscount": 0,
  "concoctions": [
    {
      "grandTotal": 2500,
      "consumedProducts": [
        {
          "notes": "-",
          "subtotal": 2500,
          "priceSellPerPackage": 2500,
          "priceSell": 2500,
          "qty": 1,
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
      ],
      "qty": 1,
      "concoctionId": "-P7SYnL5mY_LDDxmRwrt",
      "notes": "3 x 1 hari setelah makan",
      "ingredients": [
        {
          "qty": 1,
          "packagingUnit": {
            "divisor": 1,
            "dividend": 1,
            "label": "Strip",
            "key": "key_strip"
          },
          "name": "paracetamol",
          "key": "-P7SF_-VL0iZtUV4w84Y"
        }
      ],
      "packagingUnit": {
        "label": "Strip",
        "key": "key_strip"
      },
      "name": "Racikan B261127-01-1-1",
      "indexedAt": "2026-11-27T15:10:54.893721749Z",
      "_esid": "qweqwr/-P7SYnL5mY_LDDxmRwrt",
      "createdAt": 1795792254349,
      "_esindex": "ad-prod-master-concoction-default",
      "_id": "qweqwr/-P7SYnL5mY_LDDxmRwrt",
      "apotekId": "qweqwr",
      "key": "-P7SYnL5mY_LDDxmRwrt",
      "updatedAt": 1795792254349
    }
  ],
  "products": [],
  "physician": {
    "address": "kauman",
    "phone": "089999999999",
    "name": "doni",
    "specialization": "",
    "sip": "348768726183",
    "key": "-P7Sa3ahaQofvkcpo9la"
  },
  "customer": {
    "birthDate": "2004-11-23",
    "address": "lingkungan cengkong",
    "phone": "",
    "name": "dino",
    "key": "-P7S_p6hufCzXqNw-CCX"
  },
  "prescriptionDate": "2026-11-27",
  "prescriptionImageSrc": null,
  "prescriptionCode": "RXB261127-01-1-2",
  "type": null,
  "visitorRegistrationId": null,
  "handlingStatus": "open",
  "name": "Resep"
}
```

#### Transformasi Penting dari `prescription/search` (`[2]`) ke `selling/create` (`[6]`) — Observasi & Derivasi
1. **Penghilangan Metadata Root ES Resep:** Field `key`, `createdAt`, `updatedAt`, `createdByData`, `indexedAt`, `_esid`, `_esindex`, `_id`, `_score`, `sort`, `apotekId`, dan `isPartiallyRedeemed` milik dokumen `prescription` dihilangkan; hanya `prescriptionId` yang dipertahankan.
2. **Penambahan Field Kontrol pada Resep:** Klien menyertakan `prescriptionImageSrc: null`, `type: null`, dan `visitorRegistrationId: null` di dalam objek `prescriptions[0]`.
3. **Pemangkasan `customer.membershipCode` di Resep:** `membershipCode` dihapus dari `prescriptions[0].customer`, namun dimunculkan di header `data.customer`.
4. **Struktur `concoctions[0]` (16 Field) & Penambahan Pajak di `consumedProducts[]` (11 Field):**
   - Objek racikan mempertahankan metadata ES miliknya (`_esid`, `_esindex`, `_id`, `apotekId`, `indexedAt`, `createdAt`, `updatedAt`), sementara `ingredients[0].notes` (`"-"`) dihilangkan.
   - Pada `consumedProducts[0]`, klien menambahkan 3 field pajak (`taxId: null`, `taxValue: null`, `taxPercentage: null`), menyamakan struktur konsumsi bahan dengan item keranjang `products[]` pada `04-penjualan-pos.md`.
5. **Dua Level Biaya Resep vs Kasir (`priceEmbalase` & `priceService`):**
   - `prescriptions[0]` memiliki `priceEmbalase: 0`, `priceService: 0`, `priceShipping: 0`, `priceDiscount: 0`, dan `grandTotal: 2500` (berasal dari total resep saat dibuat di `/rx-redemptions`).
   - Penambahan biaya embalase saat pembayaran di kasir (`1000`) dicatat pada **`data.priceEmbalase: 1000`** di header `selling/create` sehingga **`data.grandTotal`** menjadi **`3500`** (`2500 + 1000`).

---

## 3. Konfirmasi Perubahan Stok Bahan Racikan Pasca-Penebusan (`[4]` -> `[8]` & `[10]`)

### 3.1 Perbandingan `//master/product/all-current-stock` (`[4]` vs `[8]`) — Observasi

**Sebelum Penebusan (`[4]`, `15:35:52Z`):**
```json
{
  "message": "thank you",
  "lastUpdatedAt": null,
  "stocks": {
    "-P7SF_-VL0iZtUV4w84Y": {
      "qtysum": 10,
      "values": { "1000": 10 },
      "warehouseIds": { "-Lux4OGzlSaofe1sAEt2": 10 },
      "ownerIds": { "-": 10 },
      "expireDates": { "2026-11-27": 10 },
      "batchCodes": { "0001": 10 }
    }
  }
}
```

**Sesudah Penebusan (`[8]`, `15:36:40Z`, request `updatedAtStartAt: 1795791347223`):**
```json
{
  "message": "thank you",
  "lastUpdatedAt": 1795793799243,
  "stocks": {
    "-P7SF_-VL0iZtUV4w84Y": {
      "qtysum": 9,
      "values": { "1000": 9 },
      "warehouseIds": { "-Lux4OGzlSaofe1sAEt2": 9 },
      "ownerIds": { "-": 9 },
      "expireDates": { "2026-11-27": 9 },
      "batchCodes": { "0001": 9 }
    }
  }
}
```

### 3.2 Konfirmasi Batch via `//master/product/current-stock` (`[10]`) — Observasi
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
      "qtysum": 9,
      "value": 1000
    }
  ]
}
```

### 3.3 Ringkasan Jejak Stok Produk `paracetamol` (`-P7SF_-VL0iZtUV4w84Y`) Lintas Capture

| Tahap & Sumber HAR | Operasi | Perubahan `qtysum` (Satuan Dasar `Strip`) |
| :--- | :--- | :--- |
| [01-master-produk.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/01-master-produk.md) | Pembuatan produk baru | `0` |
| [03-pembelian-stok.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/03-pembelian-stok.md) (`[34]`, `[36]`) | Pembelian `2 Box` (`dividend: 10, divisor: 1`) | `+20` -> `20` |
| [04-penjualan-pos.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/04-penjualan-pos.md) (`[12]`, `[14]`) | Penjualan POS reguler `10 Strip` (`SIN-261127-001`) | `-10` -> `10` |
| [05-pelayanan-resep.md](file:///Users/dhani/Documents/development/apotek/riset-apotek/hasil-riset/05-pelayanan-resep.md) | Buat template racikan & buat resep `"open"` (belum checkout) | `0` -> tetap `10` |
| **`06-checkout-resep-opname.har` (`[6]`, `[8]`, `[10]`)** | **Checkout resep (`1` racikan × `1 Strip` `paracetamol`) (`SIN-261127-002`)** | **`-1` -> `9`** |

**Derivasi:** Pengurangan stok bahan racikan terjadi **saat `//actions/selling/create` dieksekusi di kasir** berdasarkan `concoctions[].consumedProducts[]` (bukan saat `concoction/create` maupun `prescription/create`). Backend mengurangi tepat `1 Strip` dari batch `"0001"` (`value: 1000`, `warehouseId: -Lux4OGzlSaofe1sAEt2`), mengubah `qtysum` dari `10` menjadi `9` dan memperbarui `lastUpdatedAt` menjadi `1795793799243` (`2026-11-27T15:36:39.243Z`).

---

## 4. Unknowns Tersisa (Untuk Capture HAR Lanjutan)

1. **Mutasi `inventories[]` & `saleData.prescriptionId` pada `SIN-261127-002`:** Karena `//actions/selling/search` tidak dipanggil setelah `[6]` dalam HAR ini, isi aktual `inventories[0].saleData.prescriptionId` (apakah terisi `"-P7SaTQCfy4H89fWR10j"` atau tidak) serta perubahan `handlingStatus` pada `//master/prescription/search` (`"open"` -> `"closed"`) belum teramati langsung.
2. **Stock Opname:** Tidak ada request/response *stock opname* dalam `06-checkout-resep-opname.har`, sehingga seluruh skema API stock opname masih **unknown**.
3. **Resep Non-Racikan (`prescriptions[].products[]`) & `priceService > 0`:** Struktur item obat paten di dalam `prescriptions[].products[]` dan pengisian `priceService` non-nol belum teramati pada contoh ini.
