import { Assets, Sprite, type Texture } from "pixi.js";

export type HoverHintKind = "talk" | "inspect";

const ICONS: Record<HoverHintKind, string> = {
  talk: "/assets/ui/hover-talk.png",
  inspect: "/assets/ui/hover-inspect.png",
};

const SIZE = 22; // world units

/** A badge whose bottom centre sits at (0, 0). */
export function createHoverHint(kind: HoverHintKind) {
  const hint = new Sprite();
  hint.anchor.set(0.5, 1);
  hint.label = `hover-hint-${kind}`;
  hint.zIndex = 100; // over rain and lights
  hint.eventMode = "none";

  void Assets.load<Texture>(ICONS[kind]).then((texture) => {
    if (hint.destroyed) return;
    texture.source.scaleMode = "nearest";
    hint.texture = texture;
    hint.setSize(SIZE, SIZE);
  });

  return hint;
}
