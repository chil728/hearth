"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type WheelEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { IconButton } from "../primitives/base";
import styles from "./wheel-picker.module.css";

const STEP_PX = 40;
const TICKS = [
  { id: "t0", tier: "far" },
  { id: "t1", tier: "far" },
  { id: "t2", tier: "mid" },
  { id: "t3", tier: "mid" },
  { id: "t4", tier: "near" },
  { id: "t5", tier: "center" },
  { id: "t6", tier: "near" },
  { id: "t7", tier: "mid" },
  { id: "t8", tier: "mid" },
  { id: "t9", tier: "far" },
  { id: "t10", tier: "far" },
] as const;

export function WheelPicker({
  label,
  value,
  onChange,
  min = 1,
  max = 120,
  unit,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  unit?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const wheelAcc = useRef(0);
  const dragRef = useRef<{
    id: number;
    startY: number;
    startValue: number;
    moved: boolean;
  } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const clamp = (next: number) => Math.max(min, Math.min(max, Math.round(next)));

  function commitDraft() {
    setEditing(false);
    const parsed = Number.parseInt(draft.trim(), 10);
    if (Number.isFinite(parsed)) {
      onChange(clamp(parsed));
    }
    requestAnimationFrame(() => frameRef.current?.focus());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (editing) return;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      onChange(clamp(value - 1));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onChange(clamp(value + 1));
    } else if (event.key === "PageUp") {
      event.preventDefault();
      onChange(clamp(value - 10));
    } else if (event.key === "PageDown") {
      event.preventDefault();
      onChange(clamp(value + 10));
    } else if (event.key === "Home") {
      event.preventDefault();
      onChange(min);
    } else if (event.key === "End") {
      event.preventDefault();
      onChange(max);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setDraft(String(value));
      setEditing(true);
    }
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (editing) return;
    event.preventDefault();
    wheelAcc.current += event.deltaY;
    const steps = Math.trunc(wheelAcc.current / 36);
    if (steps !== 0) {
      wheelAcc.current -= steps * 36;
      onChange(clamp(value + steps));
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (editing || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("input")) return;
    dragRef.current = {
      id: event.pointerId,
      startY: event.clientY,
      startValue: value,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || !frame || drag.id !== event.pointerId) return;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) > 6) {
      drag.moved = true;
      setDragging(true);
      frame.setPointerCapture(event.pointerId);
    }
    if (!drag.moved) return;
    const deltaSteps = Math.round(-dy / STEP_PX);
    const next = clamp(drag.startValue + deltaSteps);
    if (next !== value) onChange(next);
    const remainder = dy + deltaSteps * STEP_PX;
    setDragOffset(Math.max(-18, Math.min(18, remainder * 0.4)));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moved && frame?.hasPointerCapture(event.pointerId)) {
      frame.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
    setDragOffset(0);
  }

  const slots = [-2, -1, 0, 1, 2].map((delta) => {
    const num = value + delta;
    return {
      delta,
      num,
      distance: Math.abs(delta),
      valid: num >= min && num <= max,
    };
  });

  return (
    <div className={styles.root}>
      <div
        ref={frameRef}
        className={styles.frame}
        role="spinbutton"
        tabIndex={editing ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={unit ? `${value} ${unit}` : String(value)}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className={styles.highlight} aria-hidden="true" />
        <div
          className={styles.reel}
          data-dragging={dragging}
          style={{ "--wheel-offset": `${dragOffset}px` } as CSSProperties}
        >
          {slots.map((slot) =>
            slot.delta === 0 && editing ? (
              <input
                ref={inputRef}
                key="editing"
                className={styles.directInput}
                type="text"
                inputMode="numeric"
                aria-label={label}
                maxLength={3}
                value={draft}
                onChange={(event) => setDraft(event.target.value.replace(/[^0-9]/g, ""))}
                onBlur={commitDraft}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitDraft();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setEditing(false);
                    requestAnimationFrame(() => frameRef.current?.focus());
                  }
                }}
              />
            ) : (
              <button
                key={slot.delta}
                type="button"
                tabIndex={-1}
                className={styles.item}
                data-distance={slot.distance}
                data-empty={!slot.valid || undefined}
                onClick={() => {
                  if (!slot.valid || dragging) return;
                  if (slot.delta === 0) {
                    setDraft(String(value));
                    setEditing(true);
                  } else {
                    onChange(slot.num);
                  }
                }}
              >
                <span>{slot.valid ? slot.num : ""}</span>
                {slot.delta === 0 && unit && <span className={styles.unit}>{unit}</span>}
              </button>
            ),
          )}
        </div>

        <div className={styles.ruler} aria-hidden="true">
          {TICKS.map((tick) => (
            <span key={tick.id} className={styles.tick} data-tier={tick.tier} />
          ))}
        </div>
      </div>

      <div className={styles.hint}>
        <IconButton
          label="減少"
          icon="remove"
          variant="outline"
          size="sm"
          disabled={value <= min}
          onClick={() => onChange(clamp(value - 1))}
        />
        <span>上下滑動或點擊數字輸入</span>
        <IconButton
          label="增加"
          icon="add"
          variant="outline"
          size="sm"
          disabled={value >= max}
          onClick={() => onChange(clamp(value + 1))}
        />
      </div>
    </div>
  );
}
