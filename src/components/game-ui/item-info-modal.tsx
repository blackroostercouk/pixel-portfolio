"use client";

import { useState } from "react";
import { InspectView } from "@/components/game-ui/inspect-view";
import type { GameInventoryItemDefinition } from "@/lib/game/core/game-schema";

type ItemInfoModalProps = {
  isOpen: boolean;
  item: GameInventoryItemDefinition | null;
  onClose: () => void;
};

export function ItemInfoModal({ isOpen, item, onClose }: ItemInfoModalProps) {
  if (!isOpen || !item) return null;
  // Remounts for each item, so it always starts on its front.
  return <ItemInspect key={item.id} item={item} onClose={onClose} />;
}

function ItemInspect({ item, onClose }: { item: GameInventoryItemDefinition; onClose: () => void }) {
  const [isTurned, setIsTurned] = useState(false);
  const back = item.alternatePreviewSrc;

  return (
    <InspectView
      images={[
        { src: item.previewSrc, alt: item.label, visible: !isTurned },
        ...(back ? [{ src: back, alt: `${item.label}, other side`, visible: isTurned }] : []),
      ]}
      title={item.title}
      text={item.description}
      hint={back ? "Click to turn it over" : undefined}
      onObjectClick={back ? () => setIsTurned((current) => !current) : undefined}
      onClose={onClose}
    />
  );
}
