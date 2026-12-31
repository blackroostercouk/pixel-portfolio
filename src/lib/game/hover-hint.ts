import { Assets, Container, Sprite, Text, type Texture } from "pixi.js";

export type HoverHintKind = "talk" | "inspect";

const ICONS: Record<HoverHintKind, string> = {
  talk: "/assets/ui/hover-talk.png",
  inspect: "/assets/ui/hover-inspect.png",
};

const SIZE = 22; // world units

/** A badge whose bottom centre sits at (0, 0), with a line of text above it if given. */
export function createHoverHint(kind: HoverHintKind, label = "") {
  const hint = new Container();
  hint.label = `hover-hint-${kind}`;
  hint.zIndex = 100; // over rain and lights
  hint.eventMode = "none";

  const badge = new Sprite();
  badge.anchor.set(0.5, 1);
  hint.addChild(badge);
  void Assets.load<Texture>(ICONS[kind]).then((texture) => {
    if (badge.destroyed) return;
    texture.source.scaleMode = "nearest";
    badge.texture = texture;
    badge.setSize(SIZE, SIZE);
  });

  if (label) {
    const text = new Text({
      text: label,
      resolution: 2,
      style: {
        fill: "#f3e3bd",
        fontFamily: "Pixelify Sans",
        fontSize: 24,
        stroke: { color: "#15100a", width: 5, join: "round" },
      },
    });
    text.anchor.set(0.5, 1);
    text.y = -SIZE - 2;
    hint.addChild(text);
  }

  return hint;
}
