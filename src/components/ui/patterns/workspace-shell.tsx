"use client";

import type { ReactNode } from "react";
import { InsetShell, InsetSidebarTrigger, type InsetShellProps } from "./inset-shell";
import { Navbar } from "../composites/layout/navbar";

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
