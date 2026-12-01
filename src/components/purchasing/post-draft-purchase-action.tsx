"use client";

import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PostDraftPurchaseAction({
  invoiceId,
  invoiceCode,
}: {
  invoiceId: string;
  invoiceCode: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handlePost() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/purchasing/${invoiceId}/post`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErrorMsg(
          json.error?.message ?? `Gagal memposting faktur ${invoiceCode}.`,
        );
        return;
      }
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" size="sm" onClick={handlePost} disabled={loading}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        {loading ? "Memposting..." : "Posting Faktur (Masuk Stok)"}
      </Button>
      {errorMsg && <p className="text-[11px] text-rose-600">{errorMsg}</p>}
    </div>
  );
}
