import { ExpiryBadge } from "@/components/ui/badge";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import type { ProductStockLotDto } from "@/server/products/dto";

export function StockLotsPanel({
  lots,
  defaultUnitLabel,
}: {
  lots: ProductStockLotDto[];
  defaultUnitLabel: string;
}) {
  return (
    <section className="rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#15221c]">
            Stok Aktif per Batch (Urutan FEFO)
          </h2>
          <p className="text-xs text-[#4d5d55]">
            Diurutkan berdasarkan tanggal kedaluwarsa terdekat (First Expired First Out).
          </p>
        </div>
      </div>

      {lots.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#cfd6d2] bg-[#f7f8f7] px-4 py-6 text-center text-xs text-[#4d5d55]">
          Belum ada lot stok aktif untuk produk ini.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#dfe3e0]">
          <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
            <thead className="bg-[#f3f5f3] text-left text-[11px] font-bold uppercase tracking-wider text-[#4d5d55]">
              <tr>
                <th className="px-3 py-2">Urutan &amp; Batch</th>
                <th className="px-3 py-2">Gudang</th>
                <th className="px-3 py-2">Tanggal ED</th>
                <th className="px-3 py-2">Tgl Masuk</th>
                <th className="px-3 py-2 text-right">Sisa / Awal</th>
                <th className="px-3 py-2 text-right">HPP / {defaultUnitLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dfe3e0] bg-[#fafbfa]">
              {lots.map((lot, idx) => (
                <tr
                  key={lot.id}
                  className={idx === 0 ? "bg-[#ebf4ef]/45" : "hover:bg-[#f7f8f7]"}
                >
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex h-5 items-center rounded px-1.5 font-mono text-[10px] font-bold tabular-nums ${
                          idx === 0
                            ? "bg-[#177a52] text-[#fafbfa]"
                            : "bg-[#eef1ef] text-[#3f4f47]"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="font-mono font-semibold text-[#15221c]">
                        {lot.batchCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-[#3f4f47]">{lot.warehouseName}</td>
                  <td className="px-3 py-2 tabular-nums">
                    <ExpiryBadge expireDate={lot.expireDate} />
                  </td>
                  <td className="px-3 py-2 tabular-nums text-[#5b6b63]">
                    {lot.suppliedAt}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#15221c]">
                    {formatIndonesianNumber(lot.qtyRemaining, 2)} /{" "}
                    {formatIndonesianNumber(lot.qtyInitial, 2)} {defaultUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-[#3f4f47]">
                    {formatRupiah(lot.unitCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
