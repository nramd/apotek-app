import { Badge } from "@/components/ui/badge";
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
    <section className="erp-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Stok Aktif per Batch (Urutan FEFO)
          </h2>
          <p className="text-xs text-slate-500">
            Diurutkan berdasarkan tanggal kedaluwarsa terdekat (First Expired First Out).
          </p>
        </div>
      </div>

      {lots.length === 0 ? (
        <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
          Belum ada lot stok aktif untuk produk ini.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2">Batch</th>
                <th className="px-3 py-2">Gudang</th>
                <th className="px-3 py-2">Tanggal ED</th>
                <th className="px-3 py-2">Tgl Masuk</th>
                <th className="px-3 py-2 text-right">Sisa / Awal</th>
                <th className="px-3 py-2 text-right">HPP / {defaultUnitLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lots.map((lot) => (
                <tr key={lot.id}>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                    {lot.batchCode}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{lot.warehouseName}</td>
                  <td className="px-3 py-2 tabular-nums">
                    <Badge tone="slate">{lot.expireDate}</Badge>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-slate-500">
                    {lot.suppliedAt}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                    {formatIndonesianNumber(lot.qtyRemaining, 2)} /{" "}
                    {formatIndonesianNumber(lot.qtyInitial, 2)} {defaultUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">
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
