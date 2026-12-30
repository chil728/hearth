"use client";

import { type PointerEvent, useEffect, useRef } from "react";
import styles from "./hearth-landscape.module.css";

/** The page heading also provides the status code for assistive technology. */
export function HearthLandscape({ code }: { code?: 403 | 404 }) {
  const wave = useRef<SVGGElement>(null);

  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function follow(event: PointerEvent<SVGSVGElement>) {
    const { currentTarget: scene, clientX, clientY, type } = event;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    cancelAnimationFrame(frame.current);
    // A tap can end before the next frame. Start its ripple immediately.
    if (type === "pointerdown") update(scene, clientX, clientY, true);
    else frame.current = requestAnimationFrame(() => update(scene, clientX, clientY, false));
  }

  function update(scene: SVGSVGElement, clientX: number, clientY: number, pressed: boolean) {
    const bounds = scene.getBoundingClientRect();
    const view = scene.viewBox.baseVal;
    const x = ((clientX - bounds.left) / bounds.width) * view.width + view.x;
    const y = ((clientY - bounds.top) / bounds.height) * view.height + view.y;
    scene.style.setProperty("--x", String(x / 240 - 1));
    scene.style.setProperty("--y", String(y / 166 - 1));
    scene.toggleAttribute("data-cabin", x > 135 && x < 343 && y > 105 && y < 234);

    const inWater = y > 234 && y < 301 && Math.abs(x - 245) < 130;
    if (pressed || (inWater && !scene.hasAttribute("data-water"))) {
      const cx = inWater ? Math.max(190, Math.min(x, 314)) : 246;
      const cy = inWater ? Math.max(245, Math.min(y, 288)) : 271;
      const ring = wave.current;
      if (ring) {
        ring.setAttribute("transform", `translate(${cx} ${cy})`);
        for (const [index, ellipse] of Array.from(ring.children).entries()) {
          for (const animation of ellipse.getAnimations()) animation.cancel();
          ellipse.animate(
            [
              { opacity: 0.85, transform: "scale(0.15)" },
              { opacity: 0, transform: "scale(1)" },
            ],
            { duration: 1050, delay: index * 180, easing: "ease-out" },
          );
        }
      }
    }
    scene.toggleAttribute("data-water", inWater);
  }

  function settle(event: PointerEvent<SVGSVGElement>) {
    const scene = event.currentTarget;
    cancelAnimationFrame(frame.current);
    scene.style.removeProperty("--x");
    scene.style.removeProperty("--y");
    scene.removeAttribute("data-cabin");
    scene.removeAttribute("data-water");
  }

  return (
    <svg
      className={styles.scene}
      viewBox={code ? "0 -54 480 386" : "0 0 480 332"}
      fill="none"
      aria-hidden="true"
      focusable="false"
      onPointerMove={follow}
      onPointerDown={follow}
      onPointerLeave={settle}
      onPointerCancel={settle}
    >
      <circle cx="238" cy={code ? 141 : 172} r={code ? 178 : 150} fill="var(--sky)" />
      <g className={styles.night} fill="var(--moon)">
        <circle cx="145" cy="85" r="2" />
        <circle cx="166" cy="67" r="1.4" />
        <circle cx="211" cy="85" r="1.6" />
        <circle cx="239" cy="49" r="2" />
        <circle cx="271" cy="74" r="1.4" />
        <circle cx="286" cy="50" r="1.1" />
        <circle cx="180" cy="102" r="1.7" />
        <circle cx="312" cy="109" r="1.3" />
        <circle cx="254" cy="96" r="1.3" />
        <circle cx="196" cy="42" r="1.3" />
      </g>
      {code && (
        <text className={styles.code} x="240" y="85" textAnchor="middle">{code}</text>
      )}
      <g transform={code ? "translate(77 -52)" : undefined}>
        <g className={styles.orbit}>
          <circle className={styles.sun} cx="316" cy="68" r="38" fill="var(--sun)" />
          <path className={styles.moon} d="M317 30a38 38 0 1 0 36 51 34 34 0 0 1-36-51Z" fill="var(--moon)" />
        </g>
      </g>
      <g className={styles.clouds} fill="var(--cloud)">
        <path d="M70 108h108c-2-9-10-15-21-14-4-26-42-25-47-2-17-4-23 4-25 9q-11-1-15 7Z" />
        <path d="M311 117h105q-7-11-22-9c-4-25-40-27-46-5q-14-4-20 8-13-1-17 6Z" />
      </g>
      <g className={styles.mountains}>
        <path d="m80 213 87-82 27 18 45-49 53 62 40-31 67 83Z" fill="var(--ridge)" />
        <path d="m194 149 45-49 25 30-22-11-8 12-6-6Z" fill="var(--snow)" />
      </g>
      <path d="M32 224c53-93 91-90 174-40 86 52 126-67 184-14l54 55Z" fill="var(--lake)" />
      <path d="M53 227c60-42 113-48 189-25 83 26 124-52 204 27Z" fill="var(--pine)" />
      <path d="M31 226h416c-23 9-79 8-97 15s63 6 57 13-67 4-90 12-4 10 41 13-38 16-85 20c-81 7-70 21-113 17-23-2-50-14-46-23s72-8 86-16-67-6-115-11-22-9 17-13-63-5-75-13q-10-7 4-14" fill="var(--water)" />
      <path d="M98 241h260l-100 11 32 5-106 1 46-9Z" fill="var(--ridge)" />
      <path className={styles.reflection} d="M287 239h26l-21 11 16 3-47 2Z" fill="var(--light)" />
      <g ref={wave} className={styles.wave} stroke="var(--snow)" strokeWidth="2">
        <ellipse rx="49" ry="8" vectorEffect="non-scaling-stroke" />
        <ellipse rx="36" ry="6" vectorEffect="non-scaling-stroke" />
      </g>
      <g className={styles.trees} fill="var(--pine)">
        <path d="M63 228 85 179H74l20-40h-9l16-34 17 34h-8l20 40h-12l23 49Z" />
        <path d="m329 221 20-50h-11l19-39h-9l17-38 17 38h-10l21 39h-12l20 50Z" />
      </g>
      <path d="m85 227 18-38H92l16-34h-7l15-30 15 30h-7l16 34h-9l18 38ZM370 227l20-43h-10l18-36h-8l16-31 15 31h-7l17 36h-10l21 43Z" fill="var(--ink)" />
      <path d="m149 169 50-57 51 57v60H149Z" fill="var(--snow)" />
      <path d="M247 168h82v61h-82Z" fill="var(--pine)" />
      <path d="M270 102h18v40h-18Z" fill="var(--ink)" />
      <g className={styles.smoke} fill="var(--cloud)">
        <circle cx="278" cy="99" r="5" />
        <circle cx="278" cy="99" r="4" />
        <circle cx="278" cy="99" r="3" />
      </g>
      <path d="M199 111h86l56 62h-92Z" fill="var(--roof)" />
      <path d="m138 175 61-65 58 64" stroke="var(--ink)" strokeWidth="9" strokeLinejoin="round" />
      <path d="M256 173h86M264 103h30" stroke="var(--ink)" strokeWidth="7" />
      <path d="M181 230v-28a18 18 0 0 1 36 0v28Z" fill="var(--blue)" />
      <circle cx="199" cy="158" r="10" fill="var(--light)" />
      <path d="M199 147v22m-11-11h22" stroke="var(--snow)" strokeWidth="3" />
      <path d="M265 188h45v25h-45Z" fill="var(--light)" />
      <path d="M280 187v27m15-27v27m-31-14h47" stroke="var(--pine)" strokeWidth="3" />
      <path d="M33 233q13-17 38-14c11-23 48-20 54 4 6-34 47-26 45 2q73-8 141 0c9-24 39-25 48-4q33-16 67 1 30-4 41 11Z" fill="var(--ink)" />
      <path className={styles.waterlines} d="M98 246h74m133 19h66m-222 31h34m-66-21h20m173 9h21" stroke="var(--lake)" strokeWidth="4" strokeLinecap="round" />
      <g transform={code ? "translate(-109 -20)" : undefined}>
        <path className={styles.birds} d="M190 58q10-2 16 7 6-10 16-11m-57 18q7 0 11 5 4-7 11-7" stroke="var(--pine)" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <path d="M57 232q-5-15-22-18m24 17q3-19 16-25m310 26q4-21 19-24" stroke="var(--sun)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
