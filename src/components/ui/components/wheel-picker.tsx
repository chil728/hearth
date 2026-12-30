"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import styles from "./wheel-picker.module.css";

const SLOT_HEIGHT = 64;
const TICK_GAP = 12;
const SPRING_K = 210;
const SPRING_C = 28.9;
const FRICTION = 4.6;
const ITEM_RADIUS = 4;
const TICK_RADIUS = 13;

function rubberBand(value: number, min: number, max: number) {
  if (value < min) {
    const over = min - value;
    return min - (over / (1 + over * 0.48)) * 0.55;
  }
  if (value > max) {
    const over = value - max;
    return max + (over / (1 + over * 0.48)) * 0.55;
  }
  return value;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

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
  const clamp = useCallback(
    (next: number) => Math.max(min, Math.min(max, next)),
    [min, max],
  );
  const clampInt = useCallback(
    (next: number) => Math.max(min, Math.min(max, Math.round(next))),
    [min, max],
  );

  const [center, setCenter] = useState(() => clampInt(value));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  const stageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef(new Map<number, HTMLButtonElement>());
  const tickRefs = useRef(new Map<number, HTMLDivElement>());

  const posRef = useRef(clampInt(value));
  const velRef = useRef(0);
  const targetRef = useRef(clampInt(value));
  const modeRef = useRef<"idle" | "drag" | "momentum" | "spring">("idle");
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const wheelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = useRef(onChange);
  const lastEmittedRef = useRef(clampInt(value));

  const dragRef = useRef<{
    id: number;
    startY: number;
    startPos: number;
    moved: boolean;
    samples: { t: number; pos: number }[];
  } | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const paint = useCallback(
    (p: number) => {
      for (const [num, node] of itemRefs.current) {
        const d = num - p;
        const absD = Math.abs(d);
        const y = d * SLOT_HEIGHT;
        const scale = Math.max(0.64, 1 - absD * 0.165);
        const rotateX = Math.max(-56, Math.min(56, -d * 18));
        node.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotateX(${rotateX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      }

      for (const [num, node] of tickRefs.current) {
        const d = num - p;
        const y = d * TICK_GAP;
        node.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
      }
    },
    [],
  );

  const syncCenter = useCallback(
    (p: number) => {
      const rounded = clampInt(p);
      setCenter((prev) => (prev === rounded ? prev : rounded));
      if (rounded !== lastEmittedRef.current) {
        lastEmittedRef.current = rounded;
        onChangeRef.current(rounded);
      }
    },
    [clampInt],
  );

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stepPhysics = useCallback(
    (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      let pos = posRef.current;
      let vel = velRef.current;
      const mode = modeRef.current;

      if (mode === "momentum") {
        vel *= Math.exp(-dt * FRICTION);
        pos += vel * dt;

        if (pos < min || pos > max) {
          const bound = pos < min ? min : max;
          const force = -280 * (pos - bound) - 26 * vel;
          vel += force * dt;
          if (Math.abs(vel) < 0.8) {
            targetRef.current = bound;
            modeRef.current = "spring";
          }
        } else if (Math.abs(vel) < 1.35) {
          targetRef.current = clampInt(pos + vel * 0.14);
          modeRef.current = "spring";
        }
      } else if (mode === "spring") {
        const target = targetRef.current;
        const force = -SPRING_K * (pos - target) - SPRING_C * vel;
        vel += force * dt;
        pos += vel * dt;

        if (Math.abs(pos - target) < 0.002 && Math.abs(vel) < 0.02) {
          posRef.current = target;
          velRef.current = 0;
          modeRef.current = "idle";
          paint(target);
          syncCenter(target);
          rafRef.current = null;
          return;
        }
      } else {
        rafRef.current = null;
        return;
      }

      posRef.current = pos;
      velRef.current = vel;
      paint(pos);
      syncCenter(pos);
      rafRef.current = requestAnimationFrame(stepPhysics);
    },
    [clampInt, max, min, paint, syncCenter],
  );

  const ensureLoop = useCallback(() => {
    if (rafRef.current === null) {
      lastTimeRef.current = performance.now();
      rafRef.current = requestAnimationFrame(stepPhysics);
    }
  }, [stepPhysics]);

  const scrollTo = useCallback(
    (next: number, instant = false) => {
      const target = clampInt(next);
      targetRef.current = target;
      if (instant || prefersReducedMotion()) {
        stopLoop();
        modeRef.current = "idle";
        posRef.current = target;
        velRef.current = 0;
        paint(target);
        syncCenter(target);
        return;
      }
      modeRef.current = "spring";
      ensureLoop();
    },
    [clampInt, ensureLoop, paint, stopLoop, syncCenter],
  );

  useEffect(() => {
    const clamped = clampInt(value);
    if (modeRef.current === "idle" && clamped !== lastEmittedRef.current) {
      lastEmittedRef.current = clamped;
      posRef.current = clamped;
      targetRef.current = clamped;
      setCenter(clamped);
      paint(clamped);
    }
  }, [value, clampInt, paint]);

  useLayoutEffect(() => {
    paint(posRef.current);
  });

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  useEffect(() => {
    return () => {
      stopLoop();
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    };
  }, [stopLoop]);

  function commitDraft() {
    setEditing(false);
    const parsed = Number.parseInt(draft.trim(), 10);
    if (Number.isFinite(parsed)) {
      scrollTo(parsed, true);
    }
    requestAnimationFrame(() => stageRef.current?.focus());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (editing) return;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      scrollTo(targetRef.current - 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      scrollTo(targetRef.current + 1);
    } else if (event.key === "PageUp") {
      event.preventDefault();
      scrollTo(targetRef.current - 10);
    } else if (event.key === "PageDown") {
      event.preventDefault();
      scrollTo(targetRef.current + 10);
    } else if (event.key === "Home") {
      event.preventDefault();
      scrollTo(min);
    } else if (event.key === "End") {
      event.preventDefault();
      scrollTo(max);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setDraft(String(center));
      setEditing(true);
    }
  }

  const editingRef = useRef(editing);
  useEffect(() => {
    editingRef.current = editing;
  }, [editing]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    function onNativeWheel(event: globalThis.WheelEvent) {
      if (editingRef.current) return;
      event.preventDefault();
      const deltaSteps = event.deltaY / 115;
      if (prefersReducedMotion()) {
        const next = clampInt(posRef.current + (deltaSteps > 0 ? 1 : -1));
        scrollTo(next, true);
        return;
      }
      const base = modeRef.current === "spring" ? targetRef.current : posRef.current;
      const nextPos = clamp(base + deltaSteps);
      targetRef.current = nextPos;
      modeRef.current = "spring";
      ensureLoop();

      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = setTimeout(() => {
        if (modeRef.current !== "drag") {
          targetRef.current = clampInt(targetRef.current);
          modeRef.current = "spring";
          ensureLoop();
        }
      }, 90);
    }
    stage.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onNativeWheel);
  }, [clamp, clampInt, ensureLoop, scrollTo]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (editing || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("input")) return;
    stopLoop();
    if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    modeRef.current = "idle";
    velRef.current = 0;
    dragRef.current = {
      id: event.pointerId,
      startY: event.clientY,
      startPos: posRef.current,
      moved: false,
      samples: [{ t: performance.now(), pos: posRef.current }],
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || drag.id !== event.pointerId) return;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) > 5) {
      drag.moved = true;
      modeRef.current = "drag";
      stage.setPointerCapture(event.pointerId);
    }
    if (!drag.moved) return;

    const raw = drag.startPos - dy / SLOT_HEIGHT;
    const damped = rubberBand(raw, min, max);
    posRef.current = damped;
    const now = performance.now();
    drag.samples.push({ t: now, pos: damped });
    if (drag.samples.length > 8) drag.samples.shift();
    paint(damped);
    syncCenter(damped);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (drag.moved && stage?.hasPointerCapture(event.pointerId)) {
      stage.releasePointerCapture(event.pointerId);
    }
    if (!drag.moved) {
      const targetButton = (event.target as HTMLElement).closest("button[data-value]");
      if (targetButton) {
        const clicked = Number(targetButton.getAttribute("data-value"));
        if (clicked === center) {
          setDraft(String(center));
          setEditing(true);
        } else {
          scrollTo(clicked);
        }
      }
      return;
    }

    if (prefersReducedMotion()) {
      scrollTo(posRef.current, true);
      return;
    }

    const now = performance.now();
    const recent = drag.samples.filter((s) => now - s.t <= 110);
    let velocity = 0;
    if (recent.length >= 2) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.008) {
        velocity = Math.max(-26, Math.min(26, (last.pos - first.pos) / dt));
      }
    }

    velRef.current = velocity;
    if (Math.abs(velocity) > 1.2) {
      modeRef.current = "momentum";
      ensureLoop();
    } else {
      targetRef.current = clampInt(posRef.current);
      modeRef.current = "spring";
      ensureLoop();
    }
  }

  const visibleItems: number[] = [];
  for (let n = center - ITEM_RADIUS; n <= center + ITEM_RADIUS; n++) {
    if (n >= min && n <= max) visibleItems.push(n);
  }

  const visibleTicks: number[] = [];
  for (let n = center - TICK_RADIUS; n <= center + TICK_RADIUS; n++) {
    if (n >= min && n <= max) visibleTicks.push(n);
  }

  return (
    <div className={styles.root}>
      <div
        ref={stageRef}
        className={styles.stage}
        role="spinbutton"
        tabIndex={editing ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={center}
        aria-valuetext={unit ? `${center} ${unit}` : String(center)}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className={styles.band} aria-hidden="true" />

        <div className={styles.drum}>
          {visibleItems.map((num) => {
            const dist = Math.abs(num - center);
            if (num === center && editing) {
              return (
                <input
                  key="editing"
                  ref={inputRef}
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
                      requestAnimationFrame(() => stageRef.current?.focus());
                    }
                  }}
                />
              );
            }
            return (
              <button
                key={num}
                ref={(node) => {
                  if (node) itemRefs.current.set(num, node);
                  else itemRefs.current.delete(num);
                }}
                type="button"
                tabIndex={-1}
                data-value={num}
                data-distance={dist}
                aria-hidden={dist > 2 ? true : undefined}
                className={styles.item}
              >
                {num}
              </button>
            );
          })}
        </div>

        {unit && !editing && (
          <span className={styles.unit} aria-hidden="true">
            {unit}
          </span>
        )}

        <div className={styles.rulerWrap} aria-hidden="true">
          {visibleTicks.map((num) => {
            const tier = num % 10 === 0 ? "major" : num % 5 === 0 ? "mid" : "minor";
            return (
              <div
                key={num}
                ref={(node) => {
                  if (node) tickRefs.current.set(num, node);
                  else tickRefs.current.delete(num);
                }}
                className={styles.tickRow}
                data-tier={tier}
              >
                {tier === "major" && <span className={styles.tickNum}>{num}</span>}
                <span className={styles.tickLine} />
              </div>
            );
          })}
        </div>

        <div className={styles.needle} aria-hidden="true" />
      </div>
    </div>
  );
}
