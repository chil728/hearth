"use client";

import type { ReactNode } from "react";
import { Button } from "../primitives/base";
import { Loading } from "../components/feedback";
import { InsetShell, InsetSidebarTrigger, type InsetShellProps } from "./inset-shell";
import { PageHeader, Stack, SiteHeader, Page } from "../components/layout";
import { Navbar } from "../components/navbar";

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
          variant={surface === "split" ? "plain" : "surface"}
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
  title, message, onRetry, home, embedded,
}: {
  title: string;
  message?: string;
  onRetry?: () => void;
  home?: boolean;
  embedded?: boolean;
}) {
  const content = message ? (
    <Stack align="start">
      <PageHeader title={title} level={embedded ? 3 : 1} />
      <div role={home ? "status" : "alert"}>{message}</div>
      {home ? (
        <Button href="/">回到家庭總覽</Button>
      ) : (
        <Button onClick={onRetry ?? (() => window.location.reload())}>重新載入</Button>
      )}
    </Stack>
  ) : (
    <Loading label={title} />
  );
  if (embedded) return content;
  return (
    <>
      {message && <SiteHeader />}
      <Page>{content}</Page>
    </>
  );
}
