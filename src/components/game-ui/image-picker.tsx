"use client";

import { useState } from "react";
import type { CollectibleItemDefinition } from "@/lib/game/types";

const fileName = (src: string) => src.split("/").pop() ?? src;

type Props = {
  label: string;
  value: string | undefined;
  options: string[];
  emptyLabel: string;
  emptyPreview?: string;
  onChange: (value: string | undefined) => void;
  // For options that are not image paths themselves (e.g. sprite ids).
  getPreview?: (value: string) => string | undefined;
  getName?: (value: string) => string;
};

export function ImagePicker({
  label,
  value,
  options,
  emptyLabel,
  emptyPreview,
  onChange,
  getPreview = (src) => src,
  getName = fileName,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const currentPreview = value ? getPreview(value) : emptyPreview;
  // Keep a saved image visible even if it is no longer in the list.
  const items = value && !options.includes(value) ? [value, ...options] : options;

  const select = (src: string | undefined) => {
    onChange(src);
    setIsOpen(false);
  };

  return (
    <div className="layout-panel__field">
      <span className="layout-panel__label">{label}</span>
      <button
        type="button"
        className="layout-image-picker__current"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
      >
        {currentPreview ? <img className="layout-image-picker__preview" src={currentPreview} alt="" /> : null}
        <span className="layout-image-picker__name">{value ? getName(value) : emptyLabel}</span>
        <span aria-hidden="true">{isOpen ? "▲" : "▼"}</span>
      </button>
      {isOpen ? (
        <div className="layout-asset-picker__grid layout-image-picker__grid">
          <button
            type="button"
            className={`layout-asset-picker__item${!value ? " is-selected" : ""}`}
            onClick={() => select(undefined)}
            aria-pressed={!value}
          >
            {emptyPreview ? <img className="layout-asset-picker__thumb" src={emptyPreview} alt="" /> : null}
            <span className="layout-asset-picker__name">{emptyLabel}</span>
          </button>
          {items.map((item) => {
            const preview = getPreview(item);
            return (
              <button
                key={item}
                type="button"
                className={`layout-asset-picker__item${value === item ? " is-selected" : ""}`}
                onClick={() => select(item)}
                aria-pressed={value === item}
                title={item}
              >
                {preview ? (
                  <img className="layout-asset-picker__thumb" src={preview} alt="" loading="lazy" />
                ) : null}
                <span className="layout-asset-picker__name">{getName(item)}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

type ItemPickerProps = {
  label: string;
  value: string | undefined;
  items: CollectibleItemDefinition[];
  emptyLabel: string;
  onChange: (itemId: string | undefined) => void;
};

/** ImagePicker over the Items Registry, showing each item's icon and label. */
export function ItemPicker({ items, ...props }: ItemPickerProps) {
  const find = (id: string) => items.find((item) => item.id === id);

  return (
    <ImagePicker
      {...props}
      options={items.map((item) => item.id)}
      getPreview={(id) => find(id)?.iconSrc || undefined}
      getName={(id) => find(id)?.label ?? id}
    />
  );
}
