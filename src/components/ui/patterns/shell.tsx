"use client";

import { type ReactNode, useId, useState } from "react";
import { IconButton } from "../primitives/base";
import { Drawer } from "../composites/feedback/feedback";
import { SiteHeader, Sidebar, type SidebarItem } from "../composites/layout/layout";
import styles from "../composites/layout/layout.module.css";

export function AppShell({
  title,
  items,
  current,
  navLabel,
  actions,
  search,
  children,
  embedded = false,
  onNavigate,
}: {
  title?: string;
  items: readonly SidebarItem[];
  current?: string;
  navLabel: string;
  actions?: ReactNode;
  search?: ReactNode;
  children: ReactNode;
  embedded?: boolean;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const Main = embedded ? "div" : "main";
  const sidebar = (
    <Sidebar
      items={items}
      current={current}
      label={navLabel}
      onNavigate={() => {
        setOpen(false);
        onNavigate?.();
      }}
    />
  );

  return (
    <div className={embedded ? `${styles.inset} ${styles.shellEmbedded}` : undefined}>
      {!embedded && (
        <a href={`#${id}`} className={styles.skip}>
          跳到主要內容
        </a>
      )}
      <SiteHeader
        title={title}
        actions={actions}
        search={search}
        menu={
          !embedded && (
            <div className={styles.menu}>
              <IconButton
                icon="menu"
                label={`開啟${navLabel}`}
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
              />
            </div>
          )
        }
      />
      <div className={styles.body}>
        <aside className={styles.aside}>
          <span>{navLabel}</span>
          {sidebar}
        </aside>
        <Main id={id} tabIndex={-1} className={styles.mainPanel}>
          {children}
        </Main>
      </div>
      {!embedded && (
        <Drawer title={navLabel} open={open} onClose={() => setOpen(false)} side="left">
          {sidebar}
        </Drawer>
      )}
    </div>
  );
}
