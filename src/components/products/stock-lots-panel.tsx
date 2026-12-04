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
    <section className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-foreground">
            Stok Aktif per Batch (Urutan FEFO)
          </h2>
          <p className="text-xs text-muted-foreground">
            Diurutkan berdasarkan tanggal kedaluwarsa terdekat (First Expired First Out).
          </p>
        </div>
      </div>

      {lots.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-6 text-center text-xs text-muted-foreground">
          Belum ada lot stok aktif untuk produk ini.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Urutan &amp; Batch</th>
                <th className="px-3 py-2">Gudang</th>
                <th className="px-3 py-2">Tanggal ED</th>
                <th className="px-3 py-2">Tgl Masuk</th>
                <th className="px-3 py-2 text-right">Sisa / Awal</th>
                <th className="px-3 py-2 text-right">HPP / {defaultUnitLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {lots.map((lot, idx) => (
                <tr
                  key={lot.id}
                  className={idx === 0 ? "bg-primary-soft/45" : "hover:bg-surface-subtle"}
                >
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex h-5 items-center rounded px-1.5 font-mono text-[10px] font-bold tabular-nums ${
                          idx === 0
                            ? "bg-primary text-[#fdfcfa]"
                            : "bg-muted text-foreground-secondary"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="font-mono font-semibold text-foreground">
                        {lot.batchCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-foreground-secondary">{lot.warehouseName}</td>
                  <td className="px-3 py-2 tabular-nums">
                    <ExpiryBadge expireDate={lot.expireDate} />
                  </td>
                  <td className="px-3 py-2 tabular-nums text-quiet">
                    {lot.suppliedAt}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatIndonesianNumber(lot.qtyRemaining, 2)} /{" "}
                    {formatIndonesianNumber(lot.qtyInitial, 2)} {defaultUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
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
