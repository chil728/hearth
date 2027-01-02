"use client";

import { Navbar, type NavbarItem } from "../../composites/layout/navbar";
import { useId, useRef } from "react";
import { Button } from "../../primitives/base";
import { type Theme, ThemeSwitch } from "../../primitives/theme";
import styles from "./welcome-screen.module.css";

// Subdivide the contours once, keeping the same silhouette on server and client.
function ridge(points: number[][], roughness: number, trees = 0) {
  let seed = points[0][1];
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function segment(x: number, y: number, end: number, height: number): string {
    const span = end - x;
    if (span > (trees ? 6 : 3)) {
      const mid = (x + end) / 2;
      const level = (height + y) / 2 + (random() - 0.5) * roughness * span ** 0.72;
      return segment(x, y, mid, level) + segment(mid, level, end, height);
    }
    const tip = trees ? `L${Math.round(x + span / 2)} ${Math.round(y - random() * trees)}` : "";
    return `${tip}L${Math.round(end)} ${Math.round(height)}`;
  }
  return points.reduce(
    (path, [x, y], i) => (i ? path + segment(points[i - 1][0], points[i - 1][1], x, y) : `M${x} ${y}`),
    "",
  );
}

const peaks = ridge(
  [
    [0, 94],
    [130, 170],
    [205, 148],
    [387, 233],
    [517, 174],
    [566, 198],
    [602, 186],
    [743, 249],
    [858, 209],
    [905, 226],
    [1100, 123],
    [1150, 149],
    [1210, 111],
    [1310, 172],
    [1440, 85],
  ],
  1.4,
);
const hills = ridge(
  [
    [0, 150],
    [147, 190],
    [210, 189],
    [430, 262],
    [570, 222],
    [710, 270],
    [920, 246],
    [1190, 167],
    [1440, 213],
  ],
  0.75,
);
const woods = ridge(
  [
    [0, 180],
    [124, 219],
    [257, 244],
    [345, 268],
    [490, 281],
    [660, 308],
    [805, 297],
    [1040, 268],
    [1280, 218],
    [1440, 158],
  ],
  0.45,
  13,
);
const left = ridge(
  [
    [0, 215],
    [95, 254],
    [146, 263],
    [245, 306],
    [363, 316],
    [460, 339],
  ],
  0.4,
  27,
);
const right = ridge(
  [
    [831, 334],
    [968, 315],
    [1110, 306],
    [1230, 298],
    [1320, 260],
    [1440, 238],
  ],
  0.45,
  27,
);

const pines = [
  [0, 416, 284],
  [33, 410, 186],
  [78, 410, 223],
  [112, 391, 129],
  [146, 377, 158],
  [179, 382, 98],
  [220, 367, 121],
  [256, 367, 80],
  [282, 369, 64],
  [330, 366, 72],
  [357, 369, 54],
  [998, 370, 62],
  [1027, 367, 107],
  [1203, 367, 91],
  [1241, 365, 154],
  [1273, 368, 101],
  [1310, 380, 212],
  [1350, 397, 164],
  [1402, 411, 283],
  [1440, 423, 208],
];
const ripples = Array.from({ length: 98 }, (_, i) => {
  const x = (i * 293) % 1440;
  const y = 315 + ((i * 47) % 182);
  return `M${x} ${y}l${10 + ((i * 17) % 84)} 1h-40Z`;
}).join("");

const stars = Array.from({ length: 105 }, (_, i) => {
  const x = (i * 811 + 43) % 1440;
  const y = (i * i * 73 + 47 * i + 23) % 585;
  if (x > 310 && x < 1130 && y > 100 && y < 490) return null;
  return <circle key={x} cx={x} cy={y} r={i % 6 === 0 ? 2 : 1.1} />;
});

function NightSky() {
  return (
    <svg className={styles.sky} aria-hidden="true" viewBox="0 0 1440 600" preserveAspectRatio="none">
      {stars}
      <g className={styles.constellation}>
        <path
          d="M1100 220 1147 161 1214 193 1228 256 1119 280Z"
          stroke="currentColor"
          strokeOpacity=".36"
          fill="none"
        />
        <circle cx="1100" cy="220" r="3" />
        <circle cx="1147" cy="161" r="3" />
        <circle cx="1214" cy="193" r="3" />
        <circle cx="1228" cy="256" r="3" />
        <circle cx="1119" cy="280" r="3" />
      </g>
    </svg>
  );
}

function Lakeside() {
  const id = useId();
  const waves = useRef<SVGGElement>(null);
  const index = useRef(0);
  return (
    <div aria-hidden="true" className={styles.scene}>
      <div className={styles.sun} />
      <div className={styles.moon}>
        <span />
      </div>
      <svg
        aria-hidden="true"
        className={styles.shore}
        onPointerDown={(event) => {
          const ring = waves.current?.children[index.current++ % 4];
          const matrix = event.currentTarget.getScreenCTM();
          if (!ring || !matrix || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
          ring.setAttribute("cx", String(point.x));
          ring.setAttribute("cy", String(point.y));
          for (const animation of ring.getAnimations()) animation.cancel();
          ring.animate(
            [
              { transform: "scale(.04)", opacity: 1 },
              { transform: "scale(1)", opacity: 0 },
            ],
            { duration: 1500, easing: "cubic-bezier(.12,.5,.28,1)" },
          );
        }}
        viewBox="0 0 1440 500"
        preserveAspectRatio="none"
      >
        <defs>
          <path
            id={id}
            d="M0 -100 -9 -73 -5 -75 -14 -57 -8 -59 -18 -39 -11 -42 -22 -21 -14 -24 -25 -6 -2 -10 -2 0H2V-10L25 -6 14 -24 21 -21 10 -42 18 -39 8 -59 14 -57 5 -75 9 -73Z"
          />
          <g id={`${id}-forest`}>
            {pines.map(([x, y, height]) => (
              <use key={x} href={`#${id}`} transform={`translate(${x} ${y}) scale(${height / 100})`} />
            ))}
            <path d="M0 369Q173 351 307 357T465 380L290 390 0 430ZM904 390Q1002 345 1160 347T1440 333V442L1240 410Z" />
          </g>
        </defs>
        <g fill="var(--distant)">
          <path d={`${peaks}V310H0Z`} />
          <path
            className={styles.birds}
            d="M182 78q16 -7 26 4 7 -17 26 -13 -18 2 -25 19 -10 -11 -27 -10M261 44q11 -5 19 2 6 -10 18 -9 -12 3 -17 14 -9 -8 -20 -7M294 99q9 -6 17 0 4 -10 17 -10 -11 3 -16 14 -7 -6 -18 -4"
            fill="var(--pine)"
          />
        </g>
        <path fill="var(--hill)" d={`${hills}V310H0Z`} />
        <path fill="var(--wood)" d={`${woods}V312H0Z`} />
        <path className={styles.water} fill="var(--lake)" d="M0 310H1440V500H0Z" />
        <path fill="var(--wood)" opacity=".32" d="M0 310H1440L906 327 790 321 684 313 492 331Z" />
        <path fill="var(--hill)" d="M296 316h190l-91 5 53 4 -130 4 104 6 -188 4Z" />
        <path fill="var(--shore)" d={`${left}L299 344 392 352 0 388Z${right}V408L931 350 995 341 831 334Z`} />
        <use
          href={`#${id}-forest`}
          fill="var(--wood)"
          opacity=".45"
          transform="translate(0 593) scale(1 -.57)"
        />
        <g className={styles.reflection}>
          <path d="M416 347h91l-67 3ZM467 354h75l-49 3ZM394 366h146l-64 3ZM439 375h76l-48 3ZM371 385h123l-69 4ZM408 400h126l-85 4ZM348 414h164l-94 3ZM422 433h86l-59 4ZM375 449h117l-68 2Z" />
          <path
            fill="var(--window)"
            d="M1040 396h94l-75 4ZM1011 406h100l-42 4ZM1055 419h92l-65 3ZM1010 438h105l-53 3Z"
          />
        </g>
        <path className={styles.ripples} fill="var(--color-text)" opacity=".18" d={ripples} />
        <g ref={waves}>
          {["a", "b", "c", "d"].map((key) => (
            <ellipse
              key={key}
              className={styles.wave}
              rx="105"
              ry="16"
              fill="none"
              stroke="var(--color-on-action)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
        <use href={`#${id}-forest`} fill="var(--pine)" />
        <path
          fill="var(--ink)"
          d="M0 370 260 388 183 400 312 409 123 428 260 451 463 481 531 500H0ZM1440 359 1308 386 1110 401 1289 413 1175 429 1344 442 1035 500H1440Z"
        />
      </svg>
      <svg aria-hidden="true" className={styles.cabin} viewBox="0 0 140 110">
        <g className={styles.smoke} fill="var(--color-bg)">
          <circle cx="104" cy="19" r="5" />
          <circle cx="104" cy="19" r="5" />
          <circle cx="104" cy="19" r="5" />
        </g>
        <path d="M99 45V19H110V45" fill="var(--ink)" />
        <path d="M11 106V61L43 23H96L127 61V106Z" fill="var(--wall)" />
        <path d="M75 61H127V106H75Z" fill="var(--timber)" />
        <path d="M2 64 42 16H99L137 64H73L42 28 12 64Z" fill="var(--color-accent-secondary)" />
        <path d="M2 64 42 16 82 64H73L42 28 12 64Z M33 106V72H53V106Z" fill="var(--ink)" />
        <path className={styles.door} d="M33 106V72H53V106Z" />
        <path className={styles.windows} fill="var(--window)" d="M36 47H49V60H36ZM86 73H99V91H86ZM107 73H120V91H107Z" />
        <path d="M0 106H140" stroke="var(--pine)" strokeWidth="8" />
      </svg>
    </div>
  );
}

export function WelcomeScreen({
  theme,
  onThemeChange,
  memberLinks,
  embedded = false,
}: {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  memberLinks?: readonly NavbarItem[];
  embedded?: boolean;
}) {
  const meteor = useRef<HTMLDivElement>(null);
  const kite = useRef<HTMLDivElement>(null);
  const Hero = embedded ? "section" : "main";
  const Heading = embedded ? "h2" : "h1";

  return (
    <div className={styles.page} data-embedded={embedded || undefined} data-theme-preview={embedded ? theme : undefined}>
      <Navbar
        variant="plain"
        brand="Hearth"
        brandHref={null}
        items={memberLinks}
        actions={
          <ThemeSwitch value={theme} onChange={onThemeChange} sync={!embedded} label="切換主題" />
        }
      />
      <Hero
        className={styles.hero}
        onPointerDown={(event) => {
          if (event.target !== event.currentTarget || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - bounds.left;
          const y = event.clientY - bounds.top;
          const dark = theme === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark";
          if (dark) {
            const star = meteor.current;
            if (!star) return;
            for (const animation of star.getAnimations()) animation.cancel();
            star.animate(
              [
                { transform: `translate(${x + 140}px,${y - 70}px) rotate(-27deg) scaleX(.1)`, opacity: 0 },
                { transform: `translate(${x}px,${y}px) rotate(-27deg)`, opacity: 1, offset: 0.4 },
                { transform: `translate(${x - 200}px,${y + 100}px) rotate(-27deg) scaleX(.1)`, opacity: 0 },
              ],
              { duration: 860, easing: "ease-out" },
            );
          } else {
            // Keep the kite clear of the central text and control.
            const side = x < bounds.width / 2 ? -1 : 1;
            kite.current?.animate(
              [
                { transform: "translate(0, 0)" },
                { transform: `translate(${side * 12}px, -16px) rotate(${side * 9}deg)` },
                { transform: "translate(0, 0)" },
              ],
              { duration: 900, easing: "ease-in-out" },
            );
          }
        }}
      >
        <NightSky />
        <div className={styles.day} aria-hidden="true">
          <svg aria-hidden="true" className={styles.cloud} viewBox="0 0 230 56">
            <path d="M0 53Q18 44 38 45Q41 27 72 31C89 -7 141 -11 157 30Q182 21 192 43Q216 44 230 53Z" />
          </svg>
          <svg aria-hidden="true" className={styles.cloud} viewBox="0 0 230 56">
            <path d="M0 53Q18 44 38 45Q41 27 72 31C89 -7 141 -11 157 30Q182 21 192 43Q216 44 230 53Z" />
          </svg>
          <div className={styles.kite} ref={kite}>
            <svg aria-hidden="true" viewBox="0 0 100 155">
              <path
                d="M44 78C53 109 5 93 21 124Q28 139 4 151"
                fill="none"
                stroke="var(--deep)"
                strokeWidth="2"
              />
              <path d="M42 81 15 24 61 3 90 42Z" fill="var(--color-accent-secondary)" />
              <path d="M42 81 15 24 53 33 61 3 90 42 53 33Z" fill="var(--blue)" />
              <path
                d="M29 97 42 104 43 91 31 106ZM14 118 30 124 29 112 13 127Z"
                fill="var(--color-accent-secondary)"
              />
            </svg>
          </div>
        </div>
        <div className={styles.meteor} ref={meteor} aria-hidden="true" />
        <Lakeside />
        <div className={styles.copy}>
          <Heading className={styles.title}>一家人的日常</Heading>
          <div className={styles.action}>
            <Button size="lg" href={memberLinks ? "/" : "/login"} fullWidth>
              {memberLinks ? "進入總覽" : "成員登入"}
            </Button>
          </div>
        </div>
      </Hero>
    </div>
  );
}
