# Page Override: Kasir POS FEFO (`/kasir`)

Mengacu pada `referensi_design/Screenshot 2026-11-28 at 22.04.28.png`:

1. **Top Summary Strip:**
   - Baris atas Kasir menampilkan input pencarian / scan barcode lebar penuh dengan hint keyboard (`[Shift + ↵]` atau `/`) dan tombol hapus/reset cepat.
   - Di kanan atas tampil **Grand Total besar** (`Rp ...`) dalam kartu aksen cobalt-biru berangka tebal `tabular-nums` agar nominal tagihan terbaca sekilas.
2. **Workspace 2-Kolom (`xl:grid-cols-[1.45fr_380px]`):**
   - **Kolom Kiri:** Quick-pick produk ringkas (saat mencari atau melihat katalog cepat) + Tabel Keranjang Kasir (`No.`, `Produk & Stok`, `Qty` dengan `-`/`+`, `Satuan`, `Harga Satuan / Grosir`, `Diskon/Unit`, `Sub Total`, hapus).
   - **Kolom Kanan:** Panel ringkasan pembayaran dengan baris rata kanan (`Subtotal`, `Diskon Struk`, `Embalase`, `Biaya Servis`), pilihan kanal pembayaran (`Tunai` + preset `Uang Pas`, `50rb`, `100rb`, plus `QRIS`, `Transfer`, `EDC`, `Kredit`), `Kembalian/Kurang Bayar`, tombol utama teal **`Bayar [F2]`**, serta panel **`Pelanggan [F7]`** & **`Dokter [F6]`** (termasuk guard SIPNAP).
3. **Bottom Utility Bar:**
   - Pita bawah berwarna cobalt/terang yang memuat shortcut keyboard aktif, tombol menonjol **`Tebus Resep [Ctrl + D]`** (menampilkan badge jumlah resep `OPEN`), info pajak & tanggal transaksi, serta gudang aktif (`Gudang Utama`).
