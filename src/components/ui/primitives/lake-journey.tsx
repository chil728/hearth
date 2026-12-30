"use client";

import { type PointerEvent, useRef } from "react";
import styles from "./lake-journey.module.css";

/** The boat, windows and ripples use the two paintings' common coordinate system. */
export function LakeJourney({ progress, initial }: { progress: number; initial?: string }) {
  const ripple = useRef<SVGGElement>(null);
  const distance = Math.min(1, Math.max(0, progress));
  const x = 218 + 340 * distance;
  const y = 1084 - 85 * distance - 133 * distance ** 2;
  const size = 1 - 0.35 * distance;

  function touchWater(event: PointerEvent<SVGSVGElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const cx = (event.clientX - bounds.left) * 1122 / bounds.width;
    const cy = (event.clientY - bounds.top) * 1402 / bounds.height;
    if (!ripple.current || cy < 848 || cy > 1310) return;
    ripple.current.setAttribute("transform", `translate(${cx} ${cy})`);
    for (const [index, ring] of Array.from(ripple.current.children).entries()) {
      for (const animation of ring.getAnimations()) animation.cancel();
      ring.animate(
        [{ opacity: 0.9, transform: "scale(.1)" }, { opacity: 0, transform: "scale(1)" }],
        { duration: 1100, delay: index * 160, easing: "ease-out" },
      );
    }
  }

  return (
    <div className={styles.lake} aria-hidden="true">
      <svg
        className={styles.art}
        viewBox="0 0 1122 1402"
        preserveAspectRatio="none"
        onPointerDown={touchWater}
        aria-hidden="true"
        focusable="false"
      >
        <g className={styles.cabin} data-arrived={distance === 1 || undefined}>
          <path fill="var(--lamp)" d="M808 581a17 17 0 0 0-15 16h15Zm5 0v16h16a18 18 0 0 0-16-16Zm-20 20a17 17 0 0 0 15 15v-15Zm20 0v15a18 18 0 0 0 16-15Z" />
          <path fill="var(--lamp)" d="m732 667 14-1v21h-14Zm18-1h14v21h-14Zm-18 25h14v20h-14Zm18 0h14v20h-14Zm107-29h14v20h-14Zm18 0h15v20h-15Zm-18 24h14v22h-14Zm18 0h15v22h-15Zm100-11 11 1v17l-11-1Zm15 1 13 1v17l-13-1Zm-15 20 11 1v18l-11-1Zm15 1 13 1v18l-13-1Z" />
          <path fill="var(--lamp)" opacity=".7" d="m735 860 169-2-18 5-147 1Zm38 16 97-3-22 6h-69Zm2 10 54 1 9 3-78 1Zm34 13 47 2-64 4Zm-31 21h34l-9 4h-40Z" />
          <g className={styles.smoke} fill="var(--color-on-action)">
            <circle cx="935" cy="486" r="7" />
            <circle cx="935" cy="486" r="5" />
            <circle cx="935" cy="486" r="8" />
          </g>
        </g>
        <g ref={ripple} fill="none" stroke="var(--color-on-action)" strokeWidth="3">
          <ellipse rx="94" ry="18" opacity="0" />
          <ellipse rx="77" ry="14" opacity="0" />
          <ellipse rx="60" ry="11" opacity="0" />
        </g>
        <g className={styles.route} style={{ transform: `translate(${x}px, ${y}px) scale(${size})` }}>
          <g fill="var(--keel)" opacity=".6">
            <path d="M-130 3Q-36-5 113 1L64 7 88 9-92 12-73 7Z" />
            <path d="M-79 19 42 16 24 21-55 23Z" />
          </g>
          <path fill="var(--sail)" opacity=".72" d="M-76 31 44 27 24 33-16 35Zm32 10 60-2-26 5Zm7 14 43-3-13 5Z" />
          <path fill="var(--color-accent-secondary)" opacity=".85" d="M-87 12 94 8 57 15-59 18ZM21 23l43-2-6 4-56 1Zm9 12 39-1-8 3-47 2Zm-3 12 32-3-7 5H18Z" />
          <g key={distance} className={styles.boat}>
            <path stroke="var(--keel)" strokeWidth="5" d="M-6-26v-204" />
            <path fill="var(--color-accent-secondary)" d="M-9-226q-23-9-57-1l17 10-14 10q29-9 54 2Z" />
            <path fill="var(--sail)" d="M-14-205Q-96-113-107-47L-14-54Z" />
            <path fill="var(--fold)" d="M-107-47q44-23 93-158v151Z" />
            <path fill="var(--sail)" d="M1-195Q97-108 103-48L1-54Z" />
            <path fill="var(--color-accent-secondary)" d="M1-195Q97-108 103-48Q67-69 1-54Z" />
            <path fill="var(--shade)" d="M1-195Q64-121 77-57Q50-63 1-54Z" />
            {initial && (
              <text x="-47" y="-83" textAnchor="middle" fontSize="37" fontWeight="700" fill="var(--keel)">
                {Array.from(initial.trim())[0]}
              </text>
            )}
            <path fill="var(--keel)" d="M-113-37Q6-27 115-42L85-3Q9 4-93-2Z" />
            <path fill="var(--sail)" d="M-114-37Q6-27 115-42L106-30Q-2-19-109-28Z" />
            <path fill="var(--color-accent-secondary)" d="M-109-28Q-3-19 106-30L100-22Q-14-12-104-21Z" />
          </g>
          <path fill="var(--color-on-action)" d="M-178 1q38-7 66-4l-6-5 70 8Zm211 0q49-1 72-16l-7 9 33 4Z" />
        </g>
      </svg>
    </div>
  );
}
