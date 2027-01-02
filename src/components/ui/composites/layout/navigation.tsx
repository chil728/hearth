"use client";

import {
  type CSSProperties,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import NextLink from "next/link";
import { Icon, IconButton, type Size } from "../../primitives/base";
import styles from "./navigation.module.css";

export function Breadcrumbs({
  items,
  current,
}: {
  items: readonly { href: string; label: string }[];
  current: string;
}) {
  return (
    <nav aria-label="麵包屑">
      <ol className={styles.crumbs}>
        {items.map((item) => (
          <li key={item.href}>
            <NextLink href={item.href}>{item.label}</NextLink>
            <Icon name="chevron-right" size="sm" />
          </li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}

export function Tabs({
  label,
  items,
  size = "md",
  selectedIndex,
  onSelectionChange,
}: {
  label: string;
  items: readonly { label: string; content: ReactNode }[];
  size?: Size;
  selectedIndex?: number;
  onSelectionChange?: (index: number) => void;
}) {
  const [active, setActive] = useState(0);
  const selected = Math.max(0, Math.min(selectedIndex ?? active, items.length - 1));
  function select(index: number) {
    if (selectedIndex === undefined) setActive(index);
    if (index !== selected) onSelectionChange?.(index);
  }
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const [animated, setAnimated] = useState(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || items.length === 0) return;

    const measure = () => {
      const tab = document.getElementById(`${id}-tab-${selected}`);
      if (!tab) return;
      setIndicator((prev) => {
        if (prev && (prev.left !== tab.offsetLeft || prev.width !== tab.offsetWidth)) {
          setAnimated(true);
        }
        return { left: tab.offsetLeft, width: tab.offsetWidth };
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [id, selected, items.length]);

  return (
    <div className={styles.tabs} data-size={size}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className={styles.tablist}
        data-measured={indicator ? "true" : undefined}
        data-animated={animated ? "true" : undefined}
      >
        {indicator && (
          <span
            className={styles.tabIndicator}
            aria-hidden="true"
            style={
              {
                "--tab-x": `${indicator.left}px`,
                "--tab-w": `${indicator.width}px`,
              } as CSSProperties
            }
          />
        )}
        {items.map(({ label }, index) => (
          <button
            type="button"
            role="tab"
            key={label}
            id={`${id}-tab-${index}`}
            aria-selected={selected === index}
            aria-controls={`${id}-panel-${index}`}
            tabIndex={selected === index ? 0 : -1}
            data-no-press=""
            onClick={() => select(index)}
            onKeyDown={(event) => {
              const next =
                event.key === "ArrowRight"
                  ? (index + 1) % items.length
                  : event.key === "ArrowLeft"
                    ? (index + items.length - 1) % items.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? items.length - 1
                        : null;
              if (next === null) return;
              event.preventDefault();
              select(next);
              document.getElementById(`${id}-tab-${next}`)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {items.map(({ label, content }, index) => (
        <div
          role="tabpanel"
          key={label}
          className={styles.panel}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Tab must reach the selected panel even if it only contains text.
          tabIndex={0}
          id={`${id}-panel-${index}`}
          aria-labelledby={`${id}-tab-${index}`}
          hidden={index !== selected}
        >
          {content}
        </div>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  pages,
  onChange,
  size = "md",
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  size?: Size;
}) {
  return (
    <nav className={styles.pagination} aria-label="分頁">
      <IconButton
        label="上一頁"
        icon="chevron-left"
        size={size}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      />
      <span aria-live="polite">
        第 {page} 頁，共 {pages} 頁
      </span>
      <IconButton
        label="下一頁"
        icon="chevron-right"
        size={size}
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      />
    </nav>
  );
}

export function Disclosure({
  title,
  defaultOpen = false,
  scrollOnOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  scrollOnOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const bodyRef = useRef<HTMLDivElement>(null);

  function toggle() {
    setOpen(!open);
    if (open || !scrollOnOpen) return;
    // Measure after expansion, including when reduced motion skips the transition.
    requestAnimationFrame(async () => {
      const body = bodyRef.current;
      if (!body) return;
      await Promise.allSettled(body.getAnimations().map((animation) => animation.finished));
      if (!body.inert && body.isConnected) body.parentElement?.scrollIntoView({ block: "nearest" });
    });
  }

  return (
    <div className={styles.disclosure} data-disclosure="" data-open={open || undefined}>
      <button
        type="button"
        className={styles.disclosureTrigger}
        aria-expanded={open}
        aria-controls={id}
        data-no-press=""
        onClick={toggle}
      >
        <span>{title}</span>
        <Icon name="expand-more" />
      </button>
      <div ref={bodyRef} id={id} className={styles.disclosureBody} inert={!open} aria-hidden={!open}>
        <div className={styles.disclosureInner}>{children}</div>
      </div>
    </div>
  );
}
