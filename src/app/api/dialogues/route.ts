import sharp from "sharp";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { type Dialogue, parseDialogue } from "@/lib/game/dialogue";

const BUCKET = "scene-builder";
const FOLDER = "dialogues";
const ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** GET lists the uploaded dialogue ids; GET ?id= returns one dialogue. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");

  if (id) {
    if (!ID_PATTERN.test(id)) return fail("Invalid dialogue id.");
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(`${FOLDER}/${id}.json`);
    if (error || !data) return fail("Dialogue not found.", 404);
    return NextResponse.json(JSON.parse(await data.text()));
  }

  const { data, error } = await supabaseAdmin.storage.from(BUCKET).list(FOLDER, { limit: 1000 });
  if (error) return fail(error.message, 500);
  const ids = (data ?? [])
    .filter((file) => file.name.endsWith(".json"))
    .map((file) => file.name.slice(0, -".json".length));
  return NextResponse.json({ ids });
}

/** Takes one .json file plus the avatar images it names. */
export async function POST(request: Request) {
  const files = (await request.formData()).getAll("files").filter((f): f is File => f instanceof File);
  const jsonFiles = files.filter((f) => f.name.toLowerCase().endsWith(".json"));
  if (jsonFiles.length !== 1) return fail("Select exactly one .json file.");
  const images = new Map(
    files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f.name)).map((f) => [f.name.toLowerCase(), f]),
  );

  let dialogue: Dialogue;
  try {
    dialogue = parseDialogue(JSON.parse(await jsonFiles[0].text()));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Invalid JSON.");
  }

  const id = String(dialogue.id).toLowerCase().replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, "");
  if (!ID_PATTERN.test(id)) return fail('"id" must be 1-64 letters, numbers, - or _.');
  dialogue.id = id;

  // Check every avatar before uploading anything.
  const avatars = Object.values(dialogue.characters).flatMap((character) =>
    Object.entries(character.avatars).map(([mood, src]) => ({ character, mood, src })),
  );
  const isLink = (src: string) => /^(https?:\/\/|\/)/.test(src);
  const missing = avatars.filter((a) => !isLink(a.src) && !images.has(a.src.toLowerCase()));
  if (missing.length) {
    return fail(`Select these images together with the JSON: ${missing.map((a) => a.src).join(", ")}`);
  }

  const storage = supabaseAdmin.storage.from(BUCKET);
  const stamp = Date.now();
  for (const { character, mood, src } of avatars) {
    if (isLink(src)) continue;
    const buffer = await sharp(Buffer.from(await images.get(src.toLowerCase())!.arrayBuffer()))
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 92 })
      .toBuffer();
    const name = src.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/g, "-");
    const path = `${FOLDER}/avatars/${id}/${name}-${stamp}.webp`;
    const { error } = await storage.upload(path, buffer, { contentType: "image/webp", upsert: true });
    if (error) return fail(error.message, 500);
    character.avatars[mood] = storage.getPublicUrl(path).data.publicUrl;
  }

  // Uploading the same id again replaces that dialogue.
  const { error } = await storage.upload(`${FOLDER}/${id}.json`, Buffer.from(JSON.stringify(dialogue, null, 2)), {
    contentType: "application/json",
    cacheControl: "0",
    upsert: true,
  });
  if (error) return fail(error.message, 500);
  return NextResponse.json({ id });
}
