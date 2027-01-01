import type { ReactNode } from "react";
import NextLink from "next/link";
import { BrandMark } from "../../primitives/base";
import styles from "./layout.module.css";

export { Sidebar, type SidebarItem } from "./sidebar";
export {
  Card,
  CardDateBadge,
  CardRow,
  type CardImage,
  type CardMetaItem,
  type CardMetric,
  type CardProps,
  type CardTag,
  type CardVariant,
} from "../display/card";

type Children = { children: ReactNode };
type Gap = 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64;

export function Stack({
  children,
  gap = 16,
  direction = "column",
  align,
  fullWidth,
  justify = "start",
}: Children & {
  gap?: Gap;
  fullWidth?: boolean;
  direction?: "row" | "column";
  align?: "start" | "center" | "end" | "stretch";
  justify?: "start" | "center" | "end" | "space-between";
}) {
  return (
    <div
      className={styles.stack}
      style={{
        gap: `var(--space-${gap / 4})`,
        width: fullWidth ? "100%" : undefined,
        flexDirection: direction,
        flexWrap: direction === "row" ? "wrap" : "nowrap",
        alignItems: align ?? (direction === "row" ? "center" : "stretch"),
        justifyContent: justify,
      }}
    >
      {children}
    </div>
  );
}

export function Grid({
  children,
  columns = 2,
  gap = 16,
}: Children & { columns?: 2 | 3; gap?: Gap }) {
  return (
    <div className={styles.grid} data-columns={columns} style={{ gap: `var(--space-${gap / 4})` }}>
      {children}
    </div>
  );
}

export function Page({ children, embedded = false }: Children & { embedded?: boolean }) {
  return embedded ? (
    <div className={styles.inset}>{children}</div>
  ) : (
    <main className={styles.page}>{children}</main>
  );
}

export function PageHeader({
  title,
  actions,
  level = 1,
}: {
  title: string;
  actions?: ReactNode;
  level?: 1 | 2 | 3;
}) {
  const Heading = level === 1 ? "h1" : level === 2 ? "h2" : "h3";
  return (
    <div className={styles.heading}>
      <Heading>{title}</Heading>
      {actions}
    </div>
  );
}

export function SiteHeader({
  title,
  brand = "Hearth",
  href = "/",
  actions,
  search,
  menu,
}: {
  title?: string;
  brand?: string;
  href?: string;
  actions?: ReactNode;
  search?: ReactNode;
  menu?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        {menu}
        <NextLink className={styles.brand} href={href}>
          <BrandMark size="md" />
          {brand}
        </NextLink>
        {title && <span className={styles.title}>{title}</span>}
        {search && <div className={styles.search}>{search}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  );
}
