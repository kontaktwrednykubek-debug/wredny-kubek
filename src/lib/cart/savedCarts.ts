import { z } from "zod";

/** Pozycja koszyka zapisywana na serwerze (bez pól liczonych na żywo). */
export const savedCartItemSchema = z.object({
  productId: z.string().min(1).max(200),
  designId: z.string().max(200).nullable().optional(),
  label: z.string().max(300),
  quantity: z.number().int().min(1).max(999),
  unitPriceGr: z.number().int().min(0).max(10_000_00),
  previewUrl: z.string().max(2000).optional(),
  variant: z
    .object({
      color: z.string().max(200).optional(),
      size: z.string().max(200).optional(),
      design: z.string().max(200).optional(),
      addons: z.array(z.string().max(200)).max(20).optional(),
    })
    .optional(),
  variantOptional: z.boolean().optional(),
  isBox: z.boolean().optional(),
});

export type SavedCartItem = z.infer<typeof savedCartItemSchema>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function cartTotals(items: SavedCartItem[]) {
  return {
    item_count: items.reduce((s, i) => s + i.quantity, 0),
    total_grosze: items.reduce((s, i) => s + i.quantity * i.unitPriceGr, 0),
  };
}

/** Po ilu godzinach bez zakupu wysyłamy przypomnienie i do kiedy ma sens. */
export const REMIND_AFTER_HOURS = 24;
export const REMIND_MAX_AGE_DAYS = 8;
