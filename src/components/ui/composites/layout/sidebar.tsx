"use client";

import NextLink from "next/link";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { Icon, type IconName } from "../../primitives/base";
import styles from "./layout.module.css";

export type SidebarItem = {
  href: string;
  label: string;
  icon?: IconName;
  count?: number;
  badge?: string;
  shortcut?: string;
};

export function Sidebar({
  items,
  label,
  current,
  onNavigate,
}: {
  label: string;
  items: readonly SidebarItem[];
  current?: string;
  onNavigate?: () => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [animated, setAnimated] = useState(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || !current) {
      setIndicator(null);
      return;
    }

    const measure = () => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        setIndicator(null);
        return;
      }
      setIndicator((prev) => {
        if (prev && (prev.top !== active.offsetTop || prev.height !== active.offsetHeight)) {
          setAnimated(true);
        }
        return { top: active.offsetTop, height: active.offsetHeight };
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [current]);

  return (
    <nav
      ref={navRef}
      className={styles.nav}
      aria-label={label}
      data-measured={indicator ? "true" : undefined}
      data-animated={animated ? "true" : undefined}
    >
      {indicator && (
        <span
          className={styles.navIndicator}
          aria-hidden="true"
          style={
            {
              "--nav-y": `${indicator.top}px`,
              "--nav-h": `${indicator.height}px`,
            } as CSSProperties
          }
        />
      )}
      {items.map(({ href, label, icon, count, badge, shortcut }) => {
        const hasTrailing = count !== undefined || Boolean(badge) || Boolean(shortcut);
        return (
          <NextLink
            key={href}
            href={href}
            aria-current={href === current ? "page" : undefined}
            onClick={onNavigate}
          >
            {icon && <Icon name={icon} />}
            <span className={styles.navLabel}>{label}</span>
            {hasTrailing && (
              <span className={styles.navTrailing}>
                {badge && <span className={styles.navBadge}>{badge}</span>}
                {shortcut && <kbd className={styles.navShortcut}>{shortcut}</kbd>}
                {count !== undefined && <span className={styles.navCount}>{count}</span>}
              </span>
            )}
          </NextLink>
        );
      })}
    </nav>
  );
}
