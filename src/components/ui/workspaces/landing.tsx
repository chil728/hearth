"use client";

import NextLink from "next/link";
import { type ReactNode, useId, useState } from "react";
import { BrandMark, Button, IconButton } from "../primitives/base";
import { Dialog, Drawer } from "../components/feedback";
import { TextField } from "../primitives/fields";
import { DitherWordmarkCanvas, SilkBeamsCanvas } from "./landing-canvas";
import { AuthCardBlock } from "../patterns/sidebar-blocks";
import { type Theme, ThemeSwitch } from "../primitives/theme";
import styles from "./landing.module.css";

export type LandingNavItem = {
  label: string;
  href: string;
};

export type FooterLink = {
  label: string;
  href: string;
};

export type FooterColumn = {
  heading: string;
  links: readonly FooterLink[];
};

export function LandingShell({
  brand = "Hearth",
  navItems = [],
  loginLabel = "登入",
  loginHref,
  footer,
  children,
}: {
  brand?: string;
  navItems?: readonly LandingNavItem[];
  loginLabel?: string;
  loginHref?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState<Theme>("system");
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  return (
    <div className={styles.landingRoot}>
      <header className={styles.navHeader}>
        <div className={styles.navInner}>
          <div className={styles.navLeft}>
            <NextLink href="/" className={styles.navBrand}>
              <BrandMark />
              <span>{brand}</span>
            </NextLink>
            {navItems.length > 0 && (
              <nav className={styles.navLinks} aria-label="主要導覽">
                {navItems.map((item) => (
                  <NextLink key={item.href} href={item.href} className={styles.navLink}>
                    {item.label}
                  </NextLink>
                ))}
              </nav>
            )}
          </div>

          <div className={styles.navRight}>
            <div className={styles.navTheme}>
              <ThemeSwitch value={theme} onChange={setTheme} />
            </div>
            {loginHref ? (
              <Button size="md" variant="entry" icon="login" href={loginHref}>
                {loginLabel}
              </Button>
            ) : (
              <Button
                size="md"
                variant="entry"
                icon="login"
                aria-haspopup="dialog"
                onClick={() => setLoginOpen(true)}
              >
                {loginLabel}
              </Button>
            )}
            {navItems.length > 0 && (
              <div className={styles.navMenuBtn}>
                <IconButton
                  icon="menu"
                  label="開啟導覽選單"
                  aria-haspopup="dialog"
                  onClick={() => setMenuOpen(true)}
                />
              </div>
            )}
          </div>
        </div>
      </header>

      {navItems.length > 0 && (
        <Drawer title={brand} open={menuOpen} onClose={() => setMenuOpen(false)} side="right">
          <nav className={styles.mobileNavList} aria-label="行動裝置導覽">
            {navItems.map((item) => (
              <NextLink
                key={item.href}
                href={item.href}
                className={styles.mobileNavLink}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </NextLink>
            ))}
          </nav>
          <div className={styles.mobileNavDivider} />
          <ThemeSwitch value={theme} onChange={setTheme} />
        </Drawer>
      )}

      {!loginHref && (
        <Dialog title={loginLabel} open={loginOpen} onClose={() => setLoginOpen(false)}>
          <AuthCardBlock />
        </Dialog>
      )}

      <main className={styles.landingMain}>{children}</main>
      {footer}
    </div>
  );
}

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
