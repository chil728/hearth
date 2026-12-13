"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Avatar, type Size } from "./base";
import styles from "./avatar-group.module.css";

export type AvatarGroupItem = {
  id?: string;
  name: string;
  src?: string;
};

export type AvatarGroupProps = {
  items: readonly AvatarGroupItem[];
  size?: Size;
  max?: number;
};

export function AvatarGroup({ items, size = "sm", max }: AvatarGroupProps) {
  const [tip, setTip] = useState<{
    label: string;
    x: number;
    y: number;
    placement: "bottom" | "top";
  } | null>(null);

  if (items.length === 0) return null;

  const limit = max && max > 0 ? max : items.length;
  const visible = items.slice(0, limit);
  const overflow = items.slice(limit);

  function showTip(label: string, el: HTMLElement) {
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: "bottom" | "top" = spaceBelow >= 44 ? "bottom" : "top";
    const x = Math.max(48, Math.min(window.innerWidth - 48, rect.left + rect.width / 2));
    setTip({
      label,
      placement,
      x,
      y: placement === "bottom" ? rect.bottom + 8 : rect.top - 8,
    });
  }

  return (
    <span className={styles.group} data-size={size}>
      {visible.map((person, index) => (
        <span
          key={person.id ?? `${person.name}-${index}`}
          className={styles.item}
          onPointerEnter={(e) => {
            if (e.pointerType !== "touch") showTip(person.name, e.currentTarget);
          }}
          onPointerLeave={() => setTip(null)}
        >
          <Avatar name={person.name} src={person.src} size={size} />
        </span>
      ))}

      {overflow.length > 0 && (
        <span
          className={styles.item}
          onPointerEnter={(e) => {
            if (e.pointerType !== "touch") {
              showTip(overflow.map((p) => p.name).join("、"), e.currentTarget);
            }
          }}
          onPointerLeave={() => setTip(null)}
        >
          <span
            className={styles.more}
            data-size={size}
            role="img"
            aria-label={`另有 ${overflow.length} 位成員`}
          >
            +{overflow.length}
          </span>
        </span>
      )}

      {tip &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            className={styles.tooltip}
            data-placement={tip.placement}
            role="tooltip"
            style={{ left: `${tip.x}px`, top: `${tip.y}px` }}
          >
            {tip.label}
          </span>,
          document.body,
        )}
    </span>
  );
}
