/** Kolumny globalnych kolorów kubka (bez opisu — patrz migracja 0026). */
export const CUP_VARIANT_BASE_COLS =
  "id, name, image_url, sort_order, stock_count, price_grosze, materials, extra_info";
export const CUP_VARIANT_COLS = `${CUP_VARIANT_BASE_COLS}, description`;

type QueryResult<T> = { data: T | null; error: { code?: string; message: string } | null };

/**
 * Pobiera warianty z kolumną `description`; jeśli migracja 0026 nie jest
 * jeszcze wgrana (Postgres 42703 = brak kolumny), ponawia bez niej,
 * żeby sklep działał dalej.
 */
export async function selectWithDescription<T>(
  run: (cols: string) => PromiseLike<QueryResult<T>>,
): Promise<QueryResult<T>> {
  const res = await run(CUP_VARIANT_COLS);
  if (res.error && (res.error.code === "42703" || /description/.test(res.error.message))) {
    return run(CUP_VARIANT_BASE_COLS);
  }
  return res;
}
