"use client";

import { Ban } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CancelPrescriptionAction({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    if (!window.confirm("Batalkan resep ini?")) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/prescriptions/${id}/cancel`, {
        method: "POST",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message: string } };
        setError(json.error?.message ?? "Gagal membatalkan resep.");
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="danger"
        size="sm"
        disabled={loading}
        onClick={handleCancel}
      >
        <Ban className="h-3.5 w-3.5" />
        {loading ? "Membatalkan..." : "Batalkan Resep"}
      </Button>
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}
