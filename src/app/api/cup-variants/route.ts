import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";
import { selectWithDescription } from "@/lib/cupVariants";

export async function GET() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await selectWithDescription<any[]>((cols) =>
    supabase.from("cup_color_variants").select(cols).order("sort_order", { ascending: true }),
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ variants: data ?? [] });
}

const postSchema = z.object({
  name: z.string().min(1).max(80),
  imageUrl: z.string().url().optional().nullable(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  stockCount: z.number().int().min(0).optional(),
  priceGrosze: z.number().int().min(0).max(1000000).nullable().optional(),
  materials: z.array(z.string().min(1).max(60)).max(20).optional(),
  extraInfo: z.array(z.string().min(1).max(80)).max(20).optional(),
  description: z.string().max(500).nullable().optional(),
  kind: z.enum(["color", "box", "drink", "mug", "chocolate"]).optional(),
});

export async function POST(req: Request) {
  const supabase = createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: profile } = await supabase
    .from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const json = await req.json().catch(() => null);
  const parsed = postSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { name, imageUrl, sortOrder, stockCount, priceGrosze, materials, extraInfo, description, kind } = parsed.data;
  const { data, error } = await supabase
    .from("cup_color_variants")
    .insert({ name, image_url: imageUrl ?? null, sort_order: sortOrder ?? 100, stock_count: stockCount ?? 0, price_grosze: priceGrosze ?? null, materials: materials ?? [], extra_info: extraInfo ?? [], ...(description?.trim() ? { description: description.trim() } : {}), ...(kind && kind !== "color" ? { kind } : {}) })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ variant: data }, { status: 201 });
}
