import "server-only";
import { Prisma } from "@prisma/client";

/**
 * Menghasilkan nomor urut atomik per apotek dan kunci sekuens di dalam transaksi Prisma.
 */
export async function nextSequence(
  tx: Prisma.TransactionClient,
  apotekId: string,
  key: string,
): Promise<number> {
  const rows = await tx.$queryRaw<{ lastValue: number }[]>`
    INSERT INTO "DocumentSequence" ("apotekId", "key", "lastValue", "updatedAt")
    VALUES (${apotekId}, ${key}, 1, NOW())
    ON CONFLICT ("apotekId", "key")
    DO UPDATE SET
      "lastValue" = "DocumentSequence"."lastValue" + 1,
      "updatedAt" = NOW()
    RETURNING "lastValue"
  `;

  if (!rows[0]) {
    throw new Error(`Gagal menghasilkan sekuens untuk kunci ${key}`);
  }
  return rows[0].lastValue;
}

/**
 * Memformat kode kontak/rekam medis berawalan prefiks 6 digit, mis. CUS000001 / EMR000001.
 */
export function formatDocumentCode(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(6, "0")}`;
}
