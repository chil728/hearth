"use client";

import { useRef, useState } from "react";
import styles from "./resize.module.css";

type HandleProps = {
  label: string;
  edge: "left" | "right" | "bottom" | "split" | "tile";
  value: number;
  min: number;
  max: number;
  reset: number;
  onPreview: (next: number | null) => void;
  onCommit: (next: number) => void;
};

export function ResizeHandle({
  label,
  edge,
  value,
  min,
  max,
  reset,
  onPreview,
  onCommit,
}: HandleProps) {
  const drag = useRef<{
    id: number;
    origin: number;
    start: number;
    scale: number;
    next: number;
  } | null>(null);
  const [active, setActive] = useState(false);
  const vertical = edge !== "bottom";
  const percent = edge === "split" || edge === "tile";
  const sign = edge === "left" ? -1 : 1;
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));
  const description = `${clamp(value)}${percent ? "%" : " px"}`;
  function end(commit: boolean) {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    setActive(false);
    onPreview(null);
    if (commit && current.start !== current.next) onCommit(current.next);
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: An adjustable splitter contains a live size readout, which a static hr cannot contain.
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-description="拖曳或用方向鍵調整，雙擊或按 Enter 還原。"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={clamp(value)}
      aria-valuetext={description}
      aria-valuemin={min}
      aria-valuemax={max}
      className={styles.handle}
      data-edge={edge}
      data-dragging={active || undefined}
      onDoubleClick={() => onCommit(reset)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && drag.current) {
          event.stopPropagation();
          end(false);
          return;
        }
        if (drag.current) return;
        const step = (percent ? 1 : 8) * (event.shiftKey ? 4 : 1) * sign;
        const delta =
          event.key === (vertical ? "ArrowRight" : "ArrowDown")
            ? step
            : event.key === (vertical ? "ArrowLeft" : "ArrowUp")
              ? -step
              : 0;
        const next =
          event.key === "Home"
            ? min
            : event.key === "End"
              ? max
              : event.key === "Enter"
                ? reset
                : delta
                  ? clamp(value + delta)
                  : undefined;
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        onCommit(next);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        target.focus({ preventScroll: true });
        const parent = target.parentElement;
        const span =
          edge === "tile"
            ? (parent?.parentElement?.clientWidth ?? 1) + 24
            : (parent?.clientWidth ?? 1);
        drag.current = {
          id: event.pointerId,
          origin: vertical ? event.clientX : event.clientY,
          start: value,
          next: value,
          scale: percent ? 100 / span : sign,
        };
        setActive(true);
        event.preventDefault();
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current || event.pointerId !== current.id) return;
        const delta = (vertical ? event.clientX : event.clientY) - current.origin;
        const next = clamp(current.start + delta * current.scale);
        if (current.next === next) return;
        current.next = next;
        onPreview(next);
      }}
      onPointerUp={(event) => {
        if (drag.current?.id === event.pointerId) end(true);
      }}
      onLostPointerCapture={() => end(false)}
      onPointerCancel={() => end(false)}
    >
      <span aria-hidden="true">{description}</span>
    </div>
  );
}

// Only the final pointer position is sent to the account. Embedded previews work without a server.
export function usePanelWidth(
  label: string,
  fallback: number,
  min: number,
  max: number,
  saved?: number,
  onChange?: (next: number) => void,
  edge: "left" | "right" = "right",
) {
  const [local, setLocal] = useState(fallback);
  const [preview, setPreview] = useState<number | null>(null);
  const width = Math.min(max, preview ?? saved ?? local);
  return {
    width,
    handle: (
      <ResizeHandle
        label={label}
        edge={edge}
        min={min}
        max={max}
        value={width}
        reset={fallback}
        onPreview={setPreview}
        onCommit={onChange ?? setLocal}
      />
    ),
  };
}
