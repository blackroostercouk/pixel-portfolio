export const BUILDER_SCENE_SELECT_PREFIX = "builder:";

export type BuilderAssetType = "prop" | "animated";
export type BuilderAnimatedPreset = "main-character" | "main-character-v2" | "character-idle" | "cat" | "wind-turbine" | "statue" | "working-desk" | "vinyl-turning" | "two-character-fight" | "small-breath-and-bre" | "character-slightly-t" | "animate-only-subtle" | "dont-change-the-ima" | "the-hands-emerge-fro" | "typing-gently" | "webflow-typing" | "frog-jump" | "frog-idle" | "copper-idle" | "moss-idle" | "moss-walk" | "moss-pickup" | "moss-lantern-walk" | "mechanical-frog-tamer" | "mecha-frog-wave" | "mecha-frog-look-up" | "mecha-frog-crouch" | "raven" | "willow-tree" | "vesper-idle" | "creation-machine" | "varn-idle" | "patrik-idle" | "master-idle" | "tubes" | "vesper-update" | "float-2" | "float-1" | "master-cocoon" | "master-cocoon-update";

export const BUILDER_ANIMATED_PRESET_OPTIONS: Array<{ id: BuilderAnimatedPreset; label: string }> = [
  { id: "main-character", label: "Main Character" },
  { id: "main-character-v2", label: "Main Character V2" },
  { id: "character-idle", label: "Character Idle" },
  { id: "cat", label: "Cat" },
  { id: "wind-turbine", label: "Wind Turbine" },
  { id: "statue", label: "Statue" },
  { id: "working-desk", label: "Working Desk" },
  { id: "vinyl-turning", label: "Vinyl Turning" },
  { id: "two-character-fight", label: "Two Character Fight" },
  { id: "small-breath-and-bre", label: "Small Breath & Bre" },
  { id: "character-slightly-t", label: "Character Slightly T" },
  { id: "animate-only-subtle", label: "Animate Only Subtle" },
  { id: "dont-change-the-ima", label: "Don't Change The Ima" },
  { id: "the-hands-emerge-fro", label: "The Hands Emerge" },
  { id: "typing-gently", label: "Typing Gently" },
  { id: "webflow-typing", label: "Webflow Typing" },
  { id: "frog-jump", label: "Frog Jump" },
  { id: "frog-idle", label: "Frog Idle" },
  { id: "copper-idle", label: "Copper Idle" },
  { id: "moss-idle", label: "Moss Idle" },
  { id: "moss-walk", label: "Moss Walk" },
  { id: "moss-pickup", label: "Moss Pickup Lantern" },
  { id: "moss-lantern-walk", label: "Moss Walk With Lantern" },
  { id: "mechanical-frog-tamer", label: "Mechanical Frog Tamer" },
  { id: "mecha-frog-wave", label: "Mecha Frog Wave" },
  { id: "mecha-frog-look-up", label: "Mecha Frog Look Up" },
  { id: "mecha-frog-crouch", label: "Mecha Frog Crouch" },
  { id: "raven", label: "Raven" },
  { id: "willow-tree", label: "Willow Tree" },
  { id: "vesper-idle", label: "Vesper" },
  { id: "creation-machine", label: "Creation Machine" },
  { id: "varn-idle", label: "Varn — The Listener" },
  { id: "patrik-idle", label: "Welcome Patrik" },
  { id: "master-idle", label: "Master" },
  { id: "tubes", label: "Tubes" },
  { id: "vesper-update", label: "Vesper Update" },
  { id: "float-2", label: "Float 2" },
  { id: "float-1", label: "Float 1" },
  { id: "master-cocoon", label: "Master Cocoon" },
  { id: "master-cocoon-update", label: "Master Cocoon Update" },
];

export const LIGHT_PARTICLE_PRESETS = {
  softMotes: {
    label: "Soft Motes",
    config: {
      enabled: true,
      color: "#f7deb0",
      count: 5,
      size: 4,
      opacity: 0.16,
      speed: 0.88,
      drift: 0.92,
      areaWidth: 56,
      areaHeight: 88,
      blendMode: "screen" as const,
    },
  },
  fireflies: {
    label: "Fireflies",
    config: {
      enabled: true,
      color: "#f9ee8d",
      count: 8,
      size: 5,
      opacity: 0.34,
      speed: 1.26,
      drift: 0.82,
      areaWidth: 86,
      areaHeight: 118,
      blendMode: "screen" as const,
    },
  },
  dust: {
    label: "Dust",
    config: {
      enabled: true,
      color: "#cdbb98",
      count: 12,
      size: 3,
      opacity: 0.12,
      speed: 0.62,
      drift: 1.18,
      areaWidth: 92,
      areaHeight: 136,
      blendMode: "lighten" as const,
    },
  },
  magic: {
    label: "Magic",
    config: {
      enabled: true,
      color: "#ffd0fa",
      count: 10,
      size: 5,
      opacity: 0.3,
      speed: 1.34,
      drift: 1.08,
      areaWidth: 96,
      areaHeight: 132,
      blendMode: "add" as const,
    },
  },
} as const;

export const INTERACTION_TARGET_LABELS: Record<string, string> = {
  character: "character",
  cat: "cat",
};

export const PLAYFUL_ITEM_USE_MESSAGES: Record<
  string,
  { default: string[]; targets?: Record<string, string[]> }
> = {
  coffee: {
    default: [
      "This coffee deserves a better destiny than that.",
      "That would be a dramatic use of coffee, but not a useful one.",
      "I admire the creativity, but this is not the coffee moment.",
      "Funny idea. Wrong target, excellent confidence.",
    ],
    targets: {
      coffee: [
        "Using coffee on coffee feels bold, recursive, and deeply unnecessary.",
        "More coffee for the coffee is not the breakthrough we need.",
      ],
      lamp: [
        "The lamp already looks fully caffeinated.",
        "I could offer the lamp a coffee, but it seems awake enough.",
      ],
      logo: [
        "My logo appreciates good taste, but it does not drink coffee.",
        "Nice try. The logo prefers attention, not espresso.",
      ],
      sign: [
        "A coffee-powered shortcut would be amazing, but the sign is not buying it.",
        "I do not think the sign accepts caffeine as a bribe.",
      ],
      character: [
        "Giving myself more coffee right now would only increase the chaos.",
        "Tempting, but I am trying to solve puzzles, not double my caffeine stack.",
      ],
      cat: [
        "Absolutely not. The cat has enough personality already.",
        "The cat does not need coffee. None of us are ready for that timeline.",
      ],
    },
  },
};

export const INFO_MODAL_STAGE_ORDER = ["normal", "updated", "final"] as const;
