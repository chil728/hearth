"use client";

import type { ReactNode } from "react";
import { InsetShell, InsetSidebarTrigger, type InsetShellProps } from "./inset-shell";
import { Navbar } from "../composites/layout/navbar";
import { DraftBoundary } from "./unsaved-changes";

export function WorkspaceShell({
  title, subtitle, actions, search, surface, draftScope, focused, ...props
}: Omit<InsetShellProps, "header" | "navbar" | "panelTone"> & {
  title: string;
  draftScope?: string;
  subtitle?: string;
  actions?: ReactNode;
  search?: ReactNode;
}) {
  const shell = (
    <InsetShell
      brand="Hearth"
      homeHref="/"
      loginHref="/login"
      settingsHref="/settings"
      profileHref="/settings?section=profile"
      navLabel="工作區導覽"
      navGroupLabel=""
      {...props}
      focused={focused}
      surface={surface}
      panelTone={surface === "split" ? undefined : "workspace"}
      navbar={
        <Navbar
          variant="surface"
          leading={focused ? undefined : <InsetSidebarTrigger />}
          titleAs={props.embedded ? "span" : "h1"}
          title={title}
          subtitle={subtitle}
          search={search}
          actions={actions}
        />
      }
    />
  );
  return props.embedded ? shell : <DraftBoundary scope={draftScope}>{shell}</DraftBoundary>;
}
