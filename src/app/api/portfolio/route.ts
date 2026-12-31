import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { PortfolioWork } from "@/lib/game/portfolio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lives in its own row of the collectible_items table, so no new table is needed.
const ROW_ID = "portfolio";

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from("collectible_items")
    .select("data")
    .eq("id", ROW_ID)
    .single();

  if (error && error.code !== "PGRST116") {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const works: PortfolioWork[] = data?.data ?? [];
  return NextResponse.json({ works });
}

export async function PUT(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const { data: auth } = token ? await supabaseAdmin.auth.getUser(token) : { data: null };
  if (!auth?.user) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }

  const body = (await request.json()) as { works?: PortfolioWork[] };
  if (!Array.isArray(body.works)) {
    return NextResponse.json({ error: "Invalid works payload." }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("collectible_items")
    .upsert({ id: ROW_ID, data: body.works }, { onConflict: "id" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
