import type { SceneDialogueConfig, SceneDialogueStep } from "@/lib/game/types";

export type DialogueSide = "left" | "right";

export type DialogueCharacter = {
  name: string;
  /** mood name → image URL. The first one is used when a line has no mood. */
  avatars: Record<string, string>;
};

export type DialogueChoice = { label: string; next: string | null };

export type DialogueNode = {
  speaker: DialogueSide;
  mood?: string;
  text: string;
  next?: string | null;
  choices?: DialogueChoice[];
  /** Registry item id or label, handed over when the dialogue ends. */
  giveItem?: string;
  /** false on a last line: ending here does not fire the object's On Complete. */
  complete?: boolean;
};

export type Dialogue = {
  id: string;
  characters: Record<DialogueSide, DialogueCharacter>;
  start: string;
  nodes: Record<string, DialogueNode>;
};

/** Throws with a readable message when the JSON cannot be played. */
export function parseDialogue(input: unknown): Dialogue {
  const fail = (message: string): never => {
    throw new Error(`Invalid dialogue: ${message}`);
  };
  const data = input as Dialogue;
  if (!data || typeof data !== "object") fail("not an object");
  if (!data.id) fail('"id" is missing');

  for (const side of ["left", "right"] as const) {
    const character = data.characters?.[side];
    if (!character?.name) fail(`characters.${side}.name is missing`);
    if (!Object.keys(character.avatars ?? {}).length) fail(`characters.${side} has no avatars`);
  }

  const nodes = data.nodes ?? fail('"nodes" is missing');
  const checkLink = (from: string, next: string | null | undefined) => {
    if (next && !nodes[next]) fail(`${from} points to unknown node "${next}"`);
  };
  if (!nodes[data.start]) fail(`start node "${data.start}" does not exist`);

  for (const [id, node] of Object.entries(nodes)) {
    if (node.speaker !== "left" && node.speaker !== "right") fail(`${id}.speaker must be "left" or "right"`);
    if (!node.text) fail(`${id}.text is missing`);
    if (node.mood && !data.characters[node.speaker].avatars[node.mood]) {
      fail(`${id} uses mood "${node.mood}" that ${data.characters[node.speaker].name} has no avatar for`);
    }
    checkLink(id, node.next);
    if (node.choices) {
      if (node.choices.length < 2 || node.choices.length > 4) fail(`${id} must have 2 to 4 choices`);
      node.choices.forEach((choice) => {
        if (!choice.label) fail(`${id} has a choice without a label`);
        checkLink(id, choice.next);
      });
    }
  }
  return data;
}

/** Dialogues shipped in public/assets/dialogue, next to the uploaded ones. */
export const BUILT_IN_DIALOGUES = ["copper-lanterns"];

/** Client side: an uploaded dialogue wins over a built-in one with the same id. */
export async function loadDialogue(id: string): Promise<Dialogue> {
  if (!/^[\w-]+$/.test(id)) throw new Error(`Invalid dialogue id "${id}"`);
  let response = await fetch(`/api/dialogues?id=${id}`, { cache: "no-store" });
  if (!response.ok) response = await fetch(`/assets/dialogue/${id}.json`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Dialogue "${id}" was not found`);
  return parseDialogue(await response.json());
}

export type DialogueProgress = { finished: Set<string>; passed: Set<string> };

/**
 * A conversation is passed when it ends on a line that is not `complete: false`.
 * One that has no such line at all is passed by finishing it.
 */
export function isPassed(dialogue: Dialogue, succeeded: boolean) {
  const canSucceed = Object.values(dialogue.nodes).some(
    (node) => !node.next && !node.choices && node.complete !== false,
  );
  return succeeded || !canSucceed;
}

/** The first step not passed yet (the last one repeats), and whether it is still locked. */
export function pickStep(config: SceneDialogueConfig, progress: DialogueProgress) {
  if (config.final && progress.passed.has(config.final.after)) {
    const step: SceneDialogueStep = { dialogueId: config.final.dialogueId };
    return { step, locked: false };
  }
  const steps: SceneDialogueStep[] = [config, ...(config.then ?? [])];
  const step = steps.find((s) => !progress.passed.has(s.dialogueId)) ?? steps[steps.length - 1];
  const locked = (step.requires ?? []).some((id) => !progress.finished.has(id));
  return { step, locked };
}

// Progress lives in this browser, like the puzzle slots, so it survives a reload.
const PROGRESS_KEY = "dialogueProgress";

export function loadDialogueProgress(): DialogueProgress {
  try {
    const stored = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}") as {
      finished?: string[];
      passed?: string[];
    };
    return { finished: new Set(stored.finished), passed: new Set(stored.passed) };
  } catch {
    return { finished: new Set(), passed: new Set() };
  }
}

export function saveDialogueProgress({ finished, passed }: DialogueProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ finished: [...finished], passed: [...passed] }));
  } catch { /* private mode: progress then lasts for this visit only */ }
}

// Items handed over by conversations, kept so a reload does not lose them.
export const DIALOGUE_ITEMS_KEY = "dialogueItems";

export function clearDialogueProgress() {
  try {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem(DIALOGUE_ITEMS_KEY);
  } catch { /* ignore */ }
}
