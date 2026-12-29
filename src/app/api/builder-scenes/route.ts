import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { LayoutSpriteSnapshot } from "@/lib/game/types";

type BuilderSceneRecord = {
  id: string;
  label: string;
  backgroundSrc: string | null;
  sprites: LayoutSpriteSnapshot[];
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Identifies the saved state, so a tab holding older data cannot overwrite newer scenes.
const versionOf = (scenes: unknown) => createHash("sha1").update(JSON.stringify(scenes)).digest("hex");

const readScenes = () =>
  supabaseAdmin.from("builder_scenes").select("data").eq("id", "singleton").single();

export async function GET() {
  const { data, error } = await readScenes();

  if (error && error.code !== "PGRST116") {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const scenes: BuilderSceneRecord[] = data?.data ?? [];
  return NextResponse.json({ scenes, version: versionOf(scenes) });
}

export async function PUT(request: Request) {
  const body = (await request.json()) as { scenes?: BuilderSceneRecord[]; baseVersion?: string };

  if (!Array.isArray(body.scenes)) {
    return NextResponse.json({ error: "Invalid scenes payload." }, { status: 400 });
  }

  const current = await readScenes();
  if (current.error && current.error.code !== "PGRST116") {
    return NextResponse.json({ error: current.error.message }, { status: 500 });
  }
  if (body.baseVersion !== versionOf(current.data?.data ?? [])) {
    return NextResponse.json({ error: "These scenes changed elsewhere. Reload the page." }, { status: 409 });
  }

  const { data, error } = await supabaseAdmin
    .from("builder_scenes")
    .upsert({ id: "singleton", data: body.scenes }, { onConflict: "id" })
    .select("data")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, version: versionOf(data.data) });
}
