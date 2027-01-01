"use client";

import NextLink from "next/link";
import { type ReactNode, useId, useState } from "react";
import { BrandMark, Button } from "../../primitives/base";
import { TextField } from "../../primitives/fields";
import { DitherWordmarkCanvas, SilkBeamsCanvas } from "./landing-canvas";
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
  description: string;
  primaryAction: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  workspaceId?: string;
  workspace?: ReactNode;
  compact?: boolean;
}) {
  const lines = title.split("\n");

  return (
    <section
      className={styles.heroBand}
      data-compact={compact || undefined}
      aria-label="Hearth"
    >
      <div className={styles.heroBackdrop} aria-hidden="true">
        <SilkBeamsCanvas />
      </div>

      <div className={styles.heroStage}>
        <div className={styles.heroGrid}>
          <h1 className={styles.heroTitle}>
            {lines.map((line, index) => (
              <span key={line} className={styles.heroTitleLine}>
                {line}
                {index < lines.length - 1 ? " " : ""}
              </span>
            ))}
          </h1>

          <div className={styles.heroAside}>
            <p className={styles.heroLead}>{description}</p>
            <div className={styles.heroActions}>
              <Button
                href={primaryAction.href}
                variant="light"
                size="lg"
                shape="pill"
                trailingIcon="arrow-forward"
              >
                {primaryAction.label}
              </Button>
              {secondaryAction && (
                <Button href={secondaryAction.href} variant="outline" size="lg" shape="pill">
                  {secondaryAction.label}
                </Button>
              )}
            </div>
          </div>
        </div>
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
  const isEmpty = !title && !description && !children;

  return (
    <section
      id={id}
      className={styles.sectionBand}
      data-tone={tone}
      data-empty={isEmpty || undefined}
      aria-label={title ? undefined : label}
    >
      {!isEmpty && (
        <div className={styles.sectionInner}>
          {title && <h2 className={styles.sectionTitle}>{title}</h2>}
          {description && <p className={styles.sectionDesc}>{description}</p>}
          {children}
        </div>
      )}
    </section>
  );
}

export function SiteFooter({
  id = "footer",
  brand = "Hearth",
  wordmark,
  tagline,
  columns,
  copyright,
  legalLinks = [],
  subscribeLabel = "接收最新消息",
  subscribePlaceholder = "name@example.com",
  subscribeButtonLabel = "訂閱",
}: {
  id?: string;
  brand?: string;
  wordmark?: string;
  tagline: string;
  columns: readonly FooterColumn[];
  copyright: string;
  legalLinks?: readonly FooterLink[];
  subscribeLabel?: string;
  subscribePlaceholder?: string;
  subscribeButtonLabel?: string;
}) {
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed.includes("@") || !trimmed.includes(".")) {
      setFeedback({ text: "請輸入有效的電子郵件地址。", error: true });
      return;
    }
    setFeedback({ text: `已登記 ${trimmed}。`, error: false });
    setEmail("");
  };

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
          <p className={styles.footerTagline}>{tagline}</p>

          <form className={styles.subscribeBlock} onSubmit={handleSubmit} noValidate>
            <div className={styles.subscribeRow}>
              <div className={styles.subscribeField}>
                <TextField
                  id={inputId}
                  label={subscribeLabel}
                  type="email"
                  placeholder={subscribePlaceholder}
                  value={email}
                  error={feedback?.error ? feedback.text : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (feedback) setFeedback(null);
                  }}
                />
              </div>
              <Button type="submit" variant="contrast" size="md">
                {subscribeButtonLabel}
              </Button>
            </div>
            {feedback && !feedback.error && (
              <p className={styles.subscribeFeedback} role="status">
                {feedback.text}
              </p>
            )}
          </form>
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

      <div className={styles.footerDitherBand}>
        <DitherWordmarkCanvas wordmark={wordmark ?? brand} />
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
