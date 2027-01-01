"use client";

import NextLink from "next/link";
import type { ReactNode } from "react";
import { BrandMark, Icon, type IconName } from "../../primitives/base";
import styles from "./navbar.module.css";

export type NavbarItem = {
  href: string;
  label: string;
  icon?: IconName;
  badge?: string;
};

export type NavbarProps = {
  leading?: ReactNode;
  brand?: string;
  brandHref?: string | null;
  title?: string;
  titleAs?: "span" | "h1";
  subtitle?: string;
  items?: readonly NavbarItem[];
  current?: string;
  navLabel?: string;
  search?: ReactNode;
  actions?: ReactNode;
  variant?: "surface" | "plain";
  sticky?: boolean;
};

export function Navbar({
  leading,
  brand,
  brandHref = "/",
  title,
  titleAs: Title = "span",
  subtitle,
  items = [],
  current,
  navLabel = "主要導覽",
  search,
  actions,
  variant = "surface",
  sticky = false,
}: NavbarProps) {
  const hasStartContext = Boolean(brand || title);
  const wordmark = brand && (
    <>
      <BrandMark />
      <span>{brand}</span>
    </>
  );

  return (
    <header
      className={styles.navbar}
      data-variant={variant}
      data-sticky={sticky || undefined}
    >
      <div className={styles.inner}>
        <div className={styles.start}>
          {leading && <div className={styles.leading}>{leading}</div>}
          {leading && hasStartContext && <span className={styles.sep} aria-hidden="true" />}

          {wordmark && (brandHref === null ? (
            <span className={styles.brand}>{wordmark}</span>
          ) : (
            <NextLink href={brandHref} className={styles.brand}>{wordmark}</NextLink>
          ))}

          {brand && title && <span className={styles.sep} aria-hidden="true" />}

          {title && (
            <div className={styles.titleGroup}>
              <Title className={styles.title}>{title}</Title>
              {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
            </div>
          )}

          {items.length > 0 && (
            <nav className={styles.nav} aria-label={navLabel}>
              {items.map((item) => (
                <NextLink
                  key={item.href}
                  href={item.href}
                  className={styles.navLink}
                  aria-current={item.href === current ? "page" : undefined}
                >
                  {item.icon && <Icon name={item.icon} size="sm" />}
                  <span>{item.label}</span>
                  {item.badge && <span className={styles.navBadge}>{item.badge}</span>}
                </NextLink>
              ))}
            </nav>
          )}
        </div>

        {(search || actions) && (
          <div className={styles.end}>
            {search && <div className={styles.search}>{search}</div>}
            {actions && <div className={styles.actions}>{actions}</div>}
          </div>
        )}
      </div>
    </header>
  );
}
