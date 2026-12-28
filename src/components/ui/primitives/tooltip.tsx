"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import styles from "./tooltip.module.css";

// The top layer escapes scroll masks, transformed panels and clipped card corners
// while inheriting the trigger's theme and chart palette.
function place(tip: HTMLElement, anchor: Element, x?: number, y?: number) {
  if (!anchor.isConnected || !tip.isConnected) return;
  const bounds = anchor.getBoundingClientRect();
  const gap = 8;
  const { clientWidth, clientHeight } = document.documentElement;
  tip.showPopover();
  const { width, height } = tip.getBoundingClientRect();
  const center = bounds.left + (x ?? bounds.width / 2);
  const below = y == null ? bounds.bottom : bounds.top + y;
  const above = y == null ? bounds.top : below;
  const top =
    below + gap + height <= clientHeight - gap
      ? below + gap
      : above - gap - height;
  tip.style.left = `${Math.max(gap, Math.min(center - width / 2, clientWidth - gap - width))}px`;
  tip.style.top = `${Math.max(gap, Math.min(top, clientHeight - gap - height))}px`;
}

// Keyboard focus and pointer hover can be on different controls.
let dismissActive: (() => void) | undefined;

function watchDismissal(hide: () => void) {
  dismissActive?.();
  dismissActive = hide;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  window.addEventListener("scroll", hide, options);
  window.addEventListener("resize", hide, options);
  window.addEventListener("blur", hide, options);
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") hide();
    },
    options,
  );
  return () => {
    controller.abort();
    if (dismissActive === hide) dismissActive = undefined;
  };
}

/** Place inside the control. The control supplies its own accessible name. */
export function Tooltip({ label }: { label: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const tip = ref.current;
    const trigger = tip?.parentElement;
    if (!tip || !trigger || !tip.showPopover) return;
    let timer: number;
    let stop: (() => void) | undefined;
    const hide = () => {
      clearTimeout(timer);
      stop?.();
      stop = undefined;
      if (tip.isConnected) tip.hidePopover();
    };
    const show = (event: PointerEvent | FocusEvent) => {
      const pointer = "pointerType" in event;
      if (pointer && event.pointerType === "touch") return;
      if (!pointer && !trigger.matches(":has(:focus-visible), :focus-visible")) return;
      hide();
      stop = watchDismissal(hide);
      timer = window.setTimeout(() => {
        if (!trigger.matches(':disabled, [aria-expanded="true"]')) place(tip, trigger);
      }, 320);
    };
    const controller = new AbortController();
    const options = { signal: controller.signal };
    trigger.addEventListener("pointerenter", show, options);
    trigger.addEventListener("focusin", show, options);
    trigger.addEventListener("pointerleave", hide, options);
    trigger.addEventListener("pointerdown", hide, options);
    trigger.addEventListener("click", hide, options);
    trigger.addEventListener("focusout", hide, options);
    return () => {
      controller.abort();
      hide();
    };
  }, []);

  return (
    <span ref={ref} popover="manual" role="tooltip" className={styles.hint}>
      {label}
    </span>
  );
}

export function ChartTooltip({
  children,
  x,
  y,
}: {
  children: ReactNode;
  x?: number;
  y?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const tip = ref.current;
    const chart = tip?.closest(".recharts-wrapper");
    if (!tip?.showPopover || !chart) return;
    const hide = () => {
      if (tip.isConnected) tip.hidePopover();
    };
    const stop = watchDismissal(hide);
    place(tip, chart, x, y);
    chart.addEventListener("focusout", hide);
    return () => {
      chart.removeEventListener("focusout", hide);
      stop();
      hide();
    };
  }, [x, y]);

  return (
    <div ref={ref} popover="manual" className={styles.chart}>
      {children}
    </div>
  );
}
