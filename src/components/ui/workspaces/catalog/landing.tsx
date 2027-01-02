"use client";

import NextLink from "next/link";
import type { ReactNode } from "react";
import { BrandMark, Button } from "../../primitives/base";
import { HearthLandscape } from "../../primitives/hearth-landscape";
import styles from "./landing.module.css";

export type FooterLink = {
  label: string;
  href: string;
};

export type FooterColumn = {
  heading: string;
  links: readonly FooterLink[];
};

export function LandingHero({
  title,
  description,
  primaryAction,
  secondaryAction,
  workspaceId = "workspace",
  workspace,
  compact = false,
}: {
  title: string;
  description?: string;
  primaryAction: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  workspaceId?: string;
  workspace?: ReactNode;
  compact?: boolean;
}) {
  return (
    <section className={styles.heroBand} data-compact={compact || undefined} aria-label={title}>
      <div className={styles.heroStage}>
        <div className={styles.heroCopy}>
          <h2 className={styles.heroTitle}>{title}</h2>
          {description && <p className={styles.heroLead}>{description}</p>}
          <div className={styles.heroActions}>
            <Button href={primaryAction.href} size="lg">{primaryAction.label}</Button>
            {secondaryAction && (
              <Button href={secondaryAction.href} variant="ghost" size="lg">
                {secondaryAction.label}
              </Button>
            )}
          </div>
        </div>
        <div className={styles.landscape} aria-hidden="true"><HearthLandscape /></div>
      </div>

      {workspace && (
        <div id={workspaceId} className={styles.workspaceStage}>
          {workspace}
        </div>
      )}
    </section>
  );
}

export function LandingSection({
  id,
  label,
  title,
  description,
  tone = "default",
  children,
}: {
  id?: string;
  label?: string;
  title?: string;
  description?: string;
  tone?: "default" | "subtle" | "accent";
  children?: ReactNode;
}) {
  if (!title && !description && !children) return null;

  return (
    <section
      id={id}
      className={styles.sectionBand}
      data-tone={tone}
      aria-label={title ? undefined : label}
    >
      <div className={styles.sectionInner}>
        {title && <h2 className={styles.sectionTitle}>{title}</h2>}
        {description && <p className={styles.sectionDesc}>{description}</p>}
        {children}
      </div>
    </section>
  );
}

export function SiteFooter({
  id = "footer",
  brand = "Hearth",
  tagline,
  columns,
  copyright,
  legalLinks = [],
}: {
  id?: string;
  brand?: string;
  tagline?: string;
  columns: readonly FooterColumn[];
  copyright: string;
  legalLinks?: readonly FooterLink[];
}) {
  const scrollToTop = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <footer id={id} className={styles.footer}>
      <div className={styles.footerTop}>
        <div className={styles.footerBrandCol}>
          <div className={styles.footerBrandName}>
            <BrandMark />
            <span>{brand}</span>
          </div>
          {tagline && <p className={styles.footerTagline}>{tagline}</p>}
        </div>

        {columns.map((column) => (
          <div key={column.heading} className={styles.footerCol}>
            <h3 className={styles.footerColHeading}>{column.heading}</h3>
            <ul className={styles.footerLinkList}>
              {column.links.map((item) => (
                <li key={`${column.heading}-${item.label}`}>
                  <NextLink href={item.href} className={styles.footerLink}>
                    {item.label}
                  </NextLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className={styles.footerBottom}>
        <div className={styles.footerBottomInner}>
          <div className={styles.footerLegalGroup}>
            <span>{copyright}</span>
            {legalLinks.map((item) => (
              <NextLink key={item.label} href={item.href} className={styles.footerLink}>
                {item.label}
              </NextLink>
            ))}
          </div>

          <Button variant="ghost" size="sm" trailingIcon="arrow-upward" onClick={scrollToTop}>
            回到頂部
          </Button>
        </div>
      </div>
    </footer>
  );
}
