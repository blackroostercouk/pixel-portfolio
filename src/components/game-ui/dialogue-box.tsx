"use client";

import { useCallback, useEffect, useState } from "react";
import type { Dialogue, DialogueNode, DialogueSide } from "@/lib/game/dialogue";

const TYPE_MS = 22;
const CLOSE_MS = 220;

type Props = {
  dialogue: Dialogue;
  /** completed is false when the player leaves with Escape. */
  onClose: (completed: boolean, giveItems: string[], succeeded: boolean) => void;
};

function Portrait({ dialogue, side, node, previous }: {
  dialogue: Dialogue;
  side: DialogueSide;
  node: DialogueNode;
  previous: DialogueNode[];
}) {
  const { name, avatars } = dialogue.characters[side];
  // A silent character keeps the mood of their last line.
  const lastLine = [...previous, node].reverse().find((line) => line.speaker === side);
  const mood = lastLine?.mood ?? Object.keys(avatars)[0];

  return (
    <div className={`dialogue__portrait ${node.speaker === side ? "is-active" : ""}`}>
      <div className="dialogue__portrait-art">
        {/* Every mood stays mounted so that changing it cross-fades without loading. */}
        {Object.entries(avatars).map(([key, src]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={key} src={src} alt={key === mood ? name : ""} className={key === mood ? "is-shown" : ""} />
        ))}
      </div>
    </div>
  );
}

export function DialogueBox({ dialogue, onClose }: Props) {
  const [path, setPath] = useState<string[]>([dialogue.start]);
  const [typed, setTyped] = useState(0);
  const [selected, setSelected] = useState(0);
  const [closing, setClosing] = useState(false);

  const node = dialogue.nodes[path[path.length - 1]];
  const previous = path.slice(0, -1).map((id) => dialogue.nodes[id]);
  const lastLine = previous[previous.length - 1];
  const isTyping = typed < node.text.length;

  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setTimeout(() => setTyped((count) => count + 1), TYPE_MS);
    return () => window.clearTimeout(timer);
  }, [typed, isTyping]);

  const close = useCallback((completed: boolean) => {
    if (closing) return;
    setClosing(true);
    const items = path.flatMap((id) => dialogue.nodes[id].giveItem ?? []);
    const succeeded = completed && node.complete !== false;
    window.setTimeout(() => onClose(completed, completed ? items : [], succeeded), CLOSE_MS);
  }, [closing, dialogue, node, onClose, path]);

  const goTo = useCallback((next: string | null | undefined) => {
    if (!next) {
      close(true);
      return;
    }
    setPath((current) => [...current, next]);
    setTyped(0);
    setSelected(0);
  }, [close]);

  const advance = useCallback(() => {
    if (isTyping) setTyped(node.text.length);
    else if (!node.choices) goTo(node.next);
  }, [goTo, isTyping, node]);

  useEffect(() => {
    // Capture phase, so the walking and layout shortcuts underneath stay quiet.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (closing || e.repeat) return;
      const choices = isTyping ? undefined : node.choices;
      if (e.key === "Escape") close(false);
      else if (choices && choices[Number(e.key) - 1]) goTo(choices[Number(e.key) - 1].next);
      else if (choices && e.key.startsWith("Arrow")) {
        const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
        setSelected((index) => (index + step + choices.length) % choices.length);
      }
      else if (e.key === " " || e.key === "Enter") {
        if (choices) goTo(choices[selected].next);
        else advance();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [advance, close, closing, goTo, isTyping, node, selected]);

  return (
    <div className={`dialogue font-pixel ${closing ? "is-closing" : ""}`} onClick={advance}>
      <div className="dialogue__panel" role="dialog" aria-modal="true" aria-label="Conversation">
        <Portrait dialogue={dialogue} side="left" node={node} previous={previous} />

        <div className="dialogue__body">
          {lastLine ? (
            <p className="dialogue__previous">
              {dialogue.characters[lastLine.speaker].name} — {lastLine.text}
            </p>
          ) : null}
          <p className="dialogue__name">{dialogue.characters[node.speaker].name}</p>
          <p className="dialogue__text" aria-label={node.text}>
            {node.text.slice(0, typed)}
            {/* Reserves the final size, so lines do not jump while typing. */}
            <span className="dialogue__untyped">{node.text.slice(typed)}</span>
          </p>

          {node.choices ? (
            <div className={`dialogue__choices ${isTyping ? "is-waiting" : ""}`}>
              {node.choices.map((choice, index) => (
                <button
                  key={choice.label}
                  type="button"
                  className={`dialogue__choice ${selected === index ? "is-selected" : ""}`}
                  aria-disabled={isTyping}
                  onMouseEnter={() => setSelected(index)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isTyping) advance();
                    else goTo(choice.next);
                  }}
                >
                  <span>[{index + 1}]</span> {choice.label}
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              className="dialogue__continue"
              onClick={(e) => {
                e.stopPropagation();
                advance();
              }}
            >
              Continue <kbd>Space</kbd>
            </button>
          )}
        </div>

        <Portrait dialogue={dialogue} side="right" node={node} previous={previous} />
      </div>
    </div>
  );
}
