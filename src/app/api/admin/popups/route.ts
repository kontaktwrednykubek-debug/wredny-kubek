import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAdmin } from "@/lib/discount/requireAdmin";
import { popupRow } from "@/lib/popups";

export const dynamic = "force-dynamic";

const MISSING =
  "Brak tabeli popups w bazie — wklej migrację 0029_popups.sql w SQL Editorze Supabase.";
const hint = (m: string) => (/popups/.test(m) && /exist|schema/i.test(m) ? MISSING : m);

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("popups")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: hint(error.message) }, { status: 500 });
  return NextResponse.json({ popups: data ?? [] });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const row = popupRow(await req.json().catch(() => ({})));
  if (!row.title) return NextResponse.json({ error: "Podaj tytuł okienka." }, { status: 400 });
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.from("popups").insert(row).select().single();
  if (error) return NextResponse.json({ error: hint(error.message) }, { status: 400 });
  return NextResponse.json({ popup: data }, { status: 201 });
}
