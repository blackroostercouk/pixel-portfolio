import type { AssetsManifest } from "pixi.js";

const characterIdleAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(4, "0");

  return {
    alias: `character-idle-${frameNumber}`,
    src: `/assets/scene/character-idle/frame_${frameNumber}.webp`,
  };
});

const catIdleAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `cat-idle-${frameNumber}`,
    src: `/assets/scene/cat-idle/frame_${frameNumber}.webp`,
  };
});

const characterCloseLaptopAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `character-close-laptop-${frameNumber}`,
    src: `/assets/scene/character-close-laptop/frame_${frameNumber}.webp`,
  };
});

const lampIdleAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `lamp-idle-${frameNumber}`,
    src: `/assets/scene/lamp-idle/frame_${frameNumber}.webp`,
  };
});

const trashMouseIdleAssets = Array.from({ length: 14 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `trash-mouse-idle-${frameNumber}`,
    src: `/assets/scene/trash-mouse-idle/frame_${frameNumber}.webp`,
  };
});

const ufoAssets = Array.from({ length: 21 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `ufo-${frameNumber}`,
    src: `/assets/scene/ufo/frame_${frameNumber}.webp`,
  };
});

const sceneTwoCharacterAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `scene2-character-${frameNumber}`,
    src: `/assets/scene/scene2-character/frame_${frameNumber}.webp`,
  };
});

const sceneTwoCharacterWalkAssets = Array.from({ length: 34 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `scene2-character-walk-${frameNumber}`,
    src: `/assets/scene/scene2-character-walk/frame_${frameNumber}.webp`,
  };
});

const sceneTwoCharacterTalkAssets = Array.from({ length: 25 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `scene2-character-talk-${frameNumber}`,
    src: `/assets/scene/scene2-character-talk/frame_${frameNumber}.png`,
  };
});

const vinylTurningAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `vinyl-turning-${frameNumber}`,
    src: `/assets/scene/vinyl-turning/frame_${frameNumber}.webp`,
  };
});

const workingDeskAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `working-desk-${frameNumber}`,
    src: `/assets/scene/working-desk/frame_${frameNumber}.webp`,
  };
});

const statueAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `statue-${frameNumber}`,
    src: `/assets/scene/statue/frame_${frameNumber}.webp`,
  };
});

const twoCharacterFightAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `two-character-fight-${frameNumber}`,
    src: `/assets/scene/two-character-fight/frame_${frameNumber}.webp`,
  };
});

const smallBreathAndBreAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `small-breath-and-bre-${frameNumber}`,
    src: `/assets/scene/small-breath-and-bre/frame_${frameNumber}.webp`,
  };
});

const theHandsEmergeFroAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `the-hands-emerge-fro-${frameNumber}`,
    src: `/assets/scene/the-hands-emerge-fro/frame_${frameNumber}.webp`,
  };
});

const dontChangeTheImaAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `dont-change-the-ima-${frameNumber}`,
    src: `/assets/scene/dont-change-the-ima/frame_${frameNumber}.webp`,
  };
});

const animateOnlySubtleAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `animate-only-subtle-${frameNumber}`,
    src: `/assets/scene/animate-only-subtle/frame_${frameNumber}.webp`,
  };
});

const characterSlightlyTAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `character-slightly-t-${frameNumber}`,
    src: `/assets/scene/character-slightly-t/frame_${frameNumber}.webp`,
  };
});

const characterV2IdleAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `character-v2-idle-${frameNumber}`,
    src: `/assets/scene/character-v2-idle/frame_${frameNumber}.webp`,
  };
});

const characterV2WalkAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `character-v2-walk-${frameNumber}`,
    src: `/assets/scene/character-v2-walk/frame_${frameNumber}.webp`,
  };
});

const webflowTypingAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `webflow-typing-${frameNumber}`,
    src: `/assets/scene/webflow-typing/frame_${frameNumber}.webp`,
  };
});

const typingGentlyAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");
  return {
    alias: `typing-gently-${frameNumber}`,
    src: `/assets/scene/typing-gently/frame_${frameNumber}.webp`,
  };
});

const windTurbineAssets = Array.from({ length: 36 }, (_, index) => {
  const frameNumber = index.toString().padStart(3, "0");

  return {
    alias: `wind-turbine-${frameNumber}`,
    src: `/assets/scene/wind-turbine/frame_${frameNumber}.webp`,
  };
});

export const sceneAssetsManifest: AssetsManifest = {
  bundles: [
    {
      name: "shared",
      assets: [
        { alias: "logo", src: "/assets/logo.webp" },
        { alias: "background", src: "/assets/scene/background_moon.webp" },
        { alias: "bubble", src: "/assets/scene/bubble_an.webp" },
        { alias: "bubbleMouse", src: "/assets/scene/bubble_mouse.webp" },
        { alias: "infoIcon", src: "/assets/scene/info_icon.webp" },
        { alias: "collectIcon", src: "/assets/scene/collect_icon.webp" },
        { alias: "character", src: "/assets/scene/karakter.webp" },
        { alias: "cat", src: "/assets/scene/kedi.webp" },
        { alias: "lamp", src: "/assets/scene/lamba.webp" },
        { alias: "bench", src: "/assets/scene/bank.webp" },
        { alias: "bag", src: "/assets/scene/bag.webp" },
        { alias: "raincot", src: "/assets/scene/raincot.webp" },
        { alias: "trash", src: "/assets/scene/cop.webp" },
        { alias: "coffee", src: "/assets/scene/kahve.webp" },
        { alias: "sign", src: "/assets/scene/tabela.webp" },
        { alias: "knottyAds", src: "/assets/scene/knottyones/ads.webp" },
        { alias: "knottyBasket1", src: "/assets/scene/knottyones/basket_1.webp" },
        { alias: "knottyBasket2", src: "/assets/scene/knottyones/basket_2.webp" },
        { alias: "knottyCenterSign", src: "/assets/scene/knottyones/center_sign.webp" },
        { alias: "knottyChair", src: "/assets/scene/knottyones/chair.webp" },
        { alias: "knottyEmptyBasket", src: "/assets/scene/knottyones/empty_basket.webp" },
        { alias: "knottyFlower", src: "/assets/scene/knottyones/flower.webp" },
        { alias: "knottyFlower2", src: "/assets/scene/knottyones/flower_2.webp" },
        { alias: "knottyFlower3", src: "/assets/scene/knottyones/flower_3.webp" },
        { alias: "knottyFlower4", src: "/assets/scene/knottyones/flower_4.webp" },
        { alias: "knottyGift", src: "/assets/scene/knottyones/gift.webp" },
        { alias: "knottyGimmick", src: "/assets/scene/knottyones/gimmick.webp" },
        { alias: "knottyKnitts", src: "/assets/scene/knottyones/knitts.webp" },
        { alias: "knottyLeadder", src: "/assets/scene/knottyones/leadder.webp" },
        { alias: "knottyLamp", src: "/assets/scene/knottyones/lamp.webp" },
        { alias: "knottyModel", src: "/assets/scene/knottyones/model.webp" },
        { alias: "knottyPaint", src: "/assets/scene/knottyones/paint.webp" },
        { alias: "knottyShopSign", src: "/assets/scene/knottyones/shop_sign.webp" },
        { alias: "knottyStone", src: "/assets/scene/knottyones/stone.webp" },
        { alias: "knottyTable", src: "/assets/scene/knottyones/table.webp" },
        { alias: "knottyWhole", src: "/assets/scene/knottyones/whole.webp" },
        { alias: "backgroundScene2", src: "/assets/scene/scene_second.webp" },
        { alias: "scene2Character", src: "/assets/scene/scene2-character/frame_000.webp" },
        { alias: "backgroundScene3", src: "/assets/scene/shopify/shopify_bg.webp" },
        { alias: "shopifyHouse", src: "/assets/scene/shopify/shopify_house.webp" },
        { alias: "shopifyBoxes", src: "/assets/scene/shopify/kutular.webp" },
        { alias: "shopifyFlowerBasket", src: "/assets/scene/shopify/cicek_sepeti.webp" },
        { alias: "shopifyUmbrella", src: "/assets/scene/shopify/shopify_umbrella.webp" },
        { alias: "backgroundScene4", src: "/assets/scene/webflow/webflow_bg.webp" },
        { alias: "webflowMainPart", src: "/assets/scene/webflow/main_part.webp" },
        { alias: "webflowCube1", src: "/assets/scene/webflow/cube_1.webp" },
        { alias: "webflowCube2", src: "/assets/scene/webflow/cube_2.webp" },
        { alias: "webflowDecor1", src: "/assets/scene/webflow/decor_1.webp" },
        { alias: "webflowDecor2", src: "/assets/scene/webflow/decor_2.webp" },
        { alias: "webflowDecor3", src: "/assets/scene/webflow/decor_3.webp" },
        { alias: "webflowDetailBar", src: "/assets/scene/webflow/detail_bar.webp" },
        { alias: "webflowGrass", src: "/assets/scene/webflow/grass.webp" },
        { alias: "webflowHerb", src: "/assets/scene/webflow/herb.webp" },
        { alias: "webflowMaskot", src: "/assets/scene/webflow/maskot.webp" },
        { alias: "webflowSandik", src: "/assets/scene/webflow/sandik.webp" },
        { alias: "webflowSign", src: "/assets/scene/webflow/sign.webp" },
        { alias: "webflowStoneDecor1", src: "/assets/scene/webflow/stone_decor_1.webp" },
        { alias: "webflowStoneDecor5", src: "/assets/scene/webflow/stone_decor_5.webp" },
        { alias: "webflowStoneDecorMashroom", src: "/assets/scene/webflow/stone_decor_mashroom.webp" },
        { alias: "webflowStoneDecorMini", src: "/assets/scene/webflow/stone_decor_mini.webp" },
        { alias: "webflowStoneGate", src: "/assets/scene/webflow/stone_gate.webp" },
        { alias: "webflowStoneLedder1", src: "/assets/scene/webflow/stone_ledder_1.webp" },
        { alias: "webflowStoneMini2", src: "/assets/scene/webflow/stone_mini_2.webp" },
        { alias: "webflowTable", src: "/assets/scene/webflow/table.webp" },
        { alias: "webflowFirstProp", src: "/assets/scene/webflow/webflow_first_prop.webp" },
        { alias: "webflowSignProp", src: "/assets/scene/webflow/webflow_sign_prop.webp" },
        { alias: "webflowDirection", src: "/assets/scene/webflow/webflow_direction.webp" },
        { alias: "ufo", src: "/assets/scene/ufo/frame_010.webp" },
        { alias: "windTurbine", src: "/assets/scene/wind-turbine/frame_000.webp" },
        { alias: "statue", src: "/assets/scene/statue/frame_000.webp" },
        { alias: "workingDesk", src: "/assets/scene/working-desk/frame_000.webp" },
        { alias: "vinylTurning", src: "/assets/scene/vinyl-turning/frame_000.webp" },
        { alias: "twoCharacterFight", src: "/assets/scene/two-character-fight/frame_000.webp" },
        { alias: "smallBreathAndBre", src: "/assets/scene/small-breath-and-bre/frame_000.webp" },
        { alias: "characterSlightlyT", src: "/assets/scene/character-slightly-t/frame_000.webp" },
        { alias: "animateOnlySubtle", src: "/assets/scene/animate-only-subtle/frame_000.webp" },
        { alias: "dontChangeTheIma", src: "/assets/scene/dont-change-the-ima/frame_000.webp" },
        { alias: "theHandsEmergeFro", src: "/assets/scene/the-hands-emerge-fro/frame_000.webp" },
        { alias: "typingGently", src: "/assets/scene/typing-gently/frame_000.webp" },
        { alias: "webflowTyping", src: "/assets/scene/webflow-typing/frame_000.webp" },
        // Spritesheet: loading it registers the frog-jump-000..035 textures.
        { alias: "frogJumpSheet", src: "/assets/scene/frog-jump/frog-jump.json" },
        { alias: "frogIdleSheet", src: "/assets/scene/frog-idle/frog-idle.json" },
        { alias: "copperIdleSheet", src: "/assets/scene/copper-idle/copper-idle.json" },
        { alias: "mossIdleSheet", src: "/assets/scene/moss-idle/moss-idle.json" },
        { alias: "mossWalkSheet", src: "/assets/scene/moss-walk/moss-walk.json" },
        { alias: "mossPickupSheet", src: "/assets/scene/moss-pickup/moss-pickup.json" },
        { alias: "mossLanternWalkSheet", src: "/assets/scene/moss-lantern-walk/moss-lantern-walk.json" },
        { alias: "mechanicalFrogTamerSheet", src: "/assets/scene/mechanical-frog-tamer/mechanical-frog-tamer.json" },
        { alias: "mechaFrogWaveSheet", src: "/assets/scene/mecha-frog-wave/mecha-frog-wave.json" },
        { alias: "mechaFrogLookUpSheet", src: "/assets/scene/mecha-frog-look-up/mecha-frog-look-up.json" },
        { alias: "ravenSheet", src: "/assets/scene/raven/raven.json" },
        { alias: "vesperIdleSheet", src: "/assets/scene/vesper-idle/vesper-idle.json" },
        { alias: "masterCocoonUpdateSheet", src: "/assets/scene/master-cocoon-update/master-cocoon-update.json" },
        { alias: "masterCocoonSheet", src: "/assets/scene/master-cocoon/master-cocoon.json" },
        { alias: "masterIdleSheet", src: "/assets/scene/master-idle/master-idle.json" },
        { alias: "float1Sheet", src: "/assets/scene/float-1/float-1.json" },
        { alias: "float2Sheet", src: "/assets/scene/float-2/float-2.json" },
        { alias: "tubesSheet", src: "/assets/scene/tubes/tubes.json" },
        { alias: "vesperUpdateSheet", src: "/assets/scene/vesper-update/vesper-update.json" },
        { alias: "patrikIdleSheet", src: "/assets/scene/patrik-idle/patrik-idle.json" },
        { alias: "varnIdleSheet", src: "/assets/scene/varn-idle/varn-idle.json" },
        { alias: "creationMachineSheet", src: "/assets/scene/creation-machine/creation-machine.json" },
        { alias: "willowTreeSheet", src: "/assets/scene/willow-tree/willow-tree.json" },
        { alias: "mechaFrogCrouchSheet", src: "/assets/scene/mecha-frog-crouch/mecha-frog-crouch.json" },
        { alias: "characterV2", src: "/assets/scene/character-v2-idle/frame_000.webp" },
        ...characterIdleAssets,
        ...characterCloseLaptopAssets,
        ...catIdleAssets,
        ...lampIdleAssets,
        ...trashMouseIdleAssets,
        ...sceneTwoCharacterAssets,
        ...sceneTwoCharacterWalkAssets,
        ...sceneTwoCharacterTalkAssets,
        ...ufoAssets,
        ...windTurbineAssets,
        ...statueAssets,
        ...workingDeskAssets,
        ...vinylTurningAssets,
        ...twoCharacterFightAssets,
        ...smallBreathAndBreAssets,
        ...characterSlightlyTAssets,
        ...animateOnlySubtleAssets,
        ...dontChangeTheImaAssets,
        ...theHandsEmergeFroAssets,
        ...typingGentlyAssets,
        ...webflowTypingAssets,
        ...characterV2IdleAssets,
        ...characterV2WalkAssets,
      ],
    },
  ],
};

// ─── Loading only what a scene uses ──────────────────────────────────────────

/** Animation folders under /assets/scene that are downloaded only for scenes using them. */
const ON_DEMAND_FOLDERS = new Set([
  "animate-only-subtle", "character-idle", "character-slightly-t", "copper-idle", "creation-machine",
  "dont-change-the-ima", "float-1", "float-2", "frog-idle", "frog-jump", "master-cocoon",
  "master-cocoon-update", "master-idle", "mecha-frog-crouch", "mecha-frog-look-up", "mecha-frog-wave",
  "mechanical-frog-tamer", "moss-idle", "moss-lantern-walk", "moss-pickup", "moss-walk", "patrik-idle",
  "raven", "small-breath-and-bre", "statue", "the-hands-emerge-fro", "tubes", "two-character-fight",
  "typing-gently", "ufo", "varn-idle", "vesper-idle", "vesper-update", "vinyl-turning", "webflow-typing",
  "willow-tree", "wind-turbine", "working-desk",
]);
/** Folders of single props, each downloaded only when a scene names it. */
const ON_DEMAND_PROP_FOLDERS = new Set(["knottyones", "shopify", "webflow"]);

type SharedAsset = { alias: string; src: string; fullSrc?: string };

/** Phones and tablets: little memory, and a screen too small to need full-size sheets. */
export const isHandheld = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** Swaps a spritesheet for its half-size copy (scripts/make-mobile-sheets.mjs). */
const forDevice = (asset: SharedAsset): SharedAsset =>
  isHandheld() && asset.src.endsWith(".json")
    ? { ...asset, src: asset.src.replace(/\.json$/, "@0.5x.json"), fullSrc: asset.src }
    : asset;

const sharedAssets = sceneAssetsManifest.bundles[0].assets as SharedAsset[];
const folderOf = (src: string) => src.split("/")[3] ?? "";
const isOnDemand = ({ src }: SharedAsset) =>
  ON_DEMAND_FOLDERS.has(folderOf(src)) || ON_DEMAND_PROP_FOLDERS.has(folderOf(src));

/** What every scene needs up front. */
export const coreAssetsManifest: AssetsManifest = {
  bundles: [{ name: "shared", assets: sharedAssets.filter((asset) => !isOnDemand(asset)) }],
};

/**
 * The on-demand assets a scene mentions, by animation name, alias or path.
 * Without a scene, all of them: the editor can switch to any animation.
 */
export function onDemandAssets(scene?: unknown): SharedAsset[] {
  const assets = sharedAssets.filter(isOnDemand);
  if (scene === undefined) return assets.map(forDevice);
  const text = JSON.stringify(scene);
  return assets.filter(({ alias, src }) => {
    const folder = folderOf(src);
    const usesAnimation = ON_DEMAND_FOLDERS.has(folder) && new RegExp(`"${folder}(-\\d{3})?"`).test(text);
    return usesAnimation || text.includes(`"${alias}"`) || text.includes(`"${src}"`);
  }).map(forDevice);
}
