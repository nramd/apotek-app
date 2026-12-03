import { connection } from "next/server";
import { ProductTableClient } from "@/components/products/product-table-client";
import { getApotekContext } from "@/lib/apotek-context";
import type { ProductListQuery } from "@/lib/validation/product";
import { listProducts } from "@/server/products/queries";

export async function ProductTable({ query }: { query: ProductListQuery }) {
  await connection();
  const ctx = await getApotekContext();
  const { items, meta } = await listProducts(ctx, query);

  return <ProductTableClient items={items} meta={meta} query={query} />;
}
