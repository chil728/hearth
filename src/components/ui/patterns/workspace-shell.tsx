"use client";

import type { ReactNode } from "react";
import { Button, Icon } from "../primitives/base";
import { Loading } from "../components/feedback";
import { InsetShell, InsetSidebarTrigger, type InsetShellProps } from "./inset-shell";
import { SiteHeader } from "../components/layout";
import { Navbar } from "../components/navbar";
import styles from "./workspace-shell.module.css";

export function WorkspaceShell({
  title, subtitle, actions, search, surface, ...props
}: Omit<InsetShellProps, "header" | "navbar" | "panelTone"> & {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  search?: ReactNode;
}) {
  return (
    <InsetShell
      brand="Hearth"
      homeHref="/"
      loginHref="/login"
      settingsHref="/settings"
      profileHref="/settings?section=profile"
      navLabel="工作區導覽"
      navGroupLabel=""
      {...props}
      surface={surface}
      panelTone={surface === "split" ? undefined : "workspace"}
      navbar={
        <Navbar
          variant="surface"
          leading={<InsetSidebarTrigger />}
          titleAs={props.embedded ? "span" : "h1"}
          title={title}
          subtitle={subtitle}
          search={search}
          actions={actions}
        />
      }
    />
  );
}

export function PageStatus({
  title,
  detail,
  message,
  onRetry,
  home,
  embedded,
}: {
  title: string;
  detail?: string;
  message?: string;
  onRetry?: () => void;
  home?: boolean;
  embedded?: boolean;
}) {
  const Heading = embedded ? "h3" : "h1";
  const content = message ? (
    <div className={styles.errorCard}>
      <span className={styles.errorIcon} data-tone={home ? undefined : "danger"} aria-hidden="true">
        <Icon name={home ? "explore-outline" : "error-outline"} />
      </span>
      <Heading className={styles.errorTitle}>{title}</Heading>
      <p className={styles.errorMessage} role={home ? "status" : "alert"}>
        {message}
      </p>
      <div className={styles.errorAction}>
        {home ? (
          <Button href="/">回到總覽</Button>
        ) : (
          <Button onClick={onRetry ?? (() => window.location.reload())}>重新載入</Button>
        )}
      </div>
    </div>
  ) : (
    <Loading size="lg" label={title} detail={detail} />
  );

  if (embedded) return <div className={styles.embedded}>{content}</div>;
  if (message) {
    return (
      <>
        <SiteHeader />
        <main className={styles.full}>{content}</main>
      </>
    );
  }
  return <main className={styles.fullStandalone}>{content}</main>;
}
