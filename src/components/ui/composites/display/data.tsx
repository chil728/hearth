"use client";

import { type CSSProperties, type ReactNode, isValidElement, useMemo, useState } from "react";
import {
  Button as Trigger,
  Dialog as AriaDialog,
  DialogTrigger,
  Popover as AriaPopover,
} from "react-aria-components";
import { Button, Icon, type Size } from "../../primitives/base";
import { EmptyState } from "../feedback/feedback";
import { Checkbox } from "../../primitives/fields";
import pickers from "../forms/pickers.module.css";
import { scrollFadeRef } from "../../foundations/scroll-fade";
import styles from "./data.module.css";

export type TableVariant = "default" | "striped" | "bordered" | "compact";

export type TableColumn = {
  id?: string;
  label: string;
  numeric?: boolean;
  sortable?: boolean;
  hideable?: boolean;
  defaultHidden?: boolean;
};

export type TableRow = {
  id: string;
  cells: readonly ReactNode[];
  sortValues?: readonly (string | number | null | undefined)[];
};

type SortState = { index: number; direction: "asc" | "desc" } | null;

function extractSortable(node: ReactNode): string | number | null {
  if (node === null || node === undefined || typeof node === "boolean") return null;
  if (typeof node === "number") return Number.isFinite(node) ? node : null;
  if (typeof node === "string") {
    const trimmed = node.trim();
    if (!trimmed || trimmed === "—") return null;
    const num = Number(trimmed.replace(/[,%\s天元個項]/g, ""));
    if (trimmed.match(/^-?\d[\d,.]*(\s*[天元個項%])?$/) && Number.isFinite(num)) {
      return num;
    }
    return trimmed;
  }
  if (Array.isArray(node)) {
    const joined = node.map((child) => extractSortable(child) ?? "").join("");
    return joined || null;
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractSortable(node.props.children);
  }
  return null;
}

const collator = new Intl.Collator("zh-Hant", { numeric: true, sensitivity: "base" });

export function DataTable({
  caption,
  columns,
  rows,
  size = "md",
  variant = "default",
  sortable = false,
  columnToggle = false,
}: {
  caption: string;
  columns: readonly TableColumn[];
  rows: readonly TableRow[];
  size?: Size;
  variant?: TableVariant;
  sortable?: boolean;
  columnToggle?: boolean;
}) {
  const columnKeys = useMemo(
    () => columns.map((column, index) => column.id ?? `${column.label}-${index}`),
    [columns],
  );

  const [hidden, setHidden] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        columns
          .map((column, index) => (column.defaultHidden ? columnKeys[index] : null))
          .filter((key): key is string => key !== null),
      ),
  );
  const [sort, setSort] = useState<SortState>(null);

  const visibleColumns = useMemo(
    () =>
      columns
        .map((column, index) => ({ column, index, key: columnKeys[index] }))
        .filter(({ key }) => !hidden.has(key)),
    [columns, columnKeys, hidden],
  );

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const { index, direction } = sort;
    const factor = direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = a.sortValues ? a.sortValues[index] ?? null : extractSortable(a.cells[index]);
      const bv = b.sortValues ? b.sortValues[index] ?? null : extractSortable(b.cells[index]);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * factor;
      }
      return collator.compare(String(av), String(bv)) * factor;
    });
  }, [rows, sort]);

  function toggleSort(columnIndex: number) {
    setSort((prev) => {
      if (!prev || prev.index !== columnIndex) {
        return { index: columnIndex, direction: "asc" };
      }
      if (prev.direction === "asc") {
        return { index: columnIndex, direction: "desc" };
      }
      return null;
    });
  }

  function toggleColumn(key: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else if (columns.length - next.size > 1) {
        next.add(key);
      }
      return next;
    });
  }

  const showToolbar = columnToggle && rows.length > 0;

  return (
    <div className={styles.wrap} data-size={size} data-variant={variant}>
      {showToolbar && (
        <div className={styles.toolbar}>
          <span className={styles.captionTitle}>{caption}</span>
          <DialogTrigger>
            <Trigger aria-label="設定顯示欄位" render={props => (
              <Button {...props} variant="outline" size="sm" icon="view-column-outline">
                欄位{hidden.size > 0 ? ` (${visibleColumns.length}/${columns.length})` : ""}
              </Button>
            )} />
            <AriaPopover className={pickers.popup} placement="bottom end" offset={6}>
              <AriaDialog ref={scrollFadeRef} aria-label="顯示欄位" className={styles.colMenu}>
                <div className={styles.colMenuHeader}>
                  <span>顯示欄位</span>
                  {hidden.size > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setHidden(new Set())}
                    >
                      重設
                    </Button>
                  )}
                </div>
                <div className={styles.colList}>
                  {columns.map((column, index) => {
                    const key = columnKeys[index];
                    const isVisible = !hidden.has(key);
                    const locked =
                      column.hideable === false || (isVisible && visibleColumns.length <= 1);
                    return (
                      <Checkbox
                        key={key}
                        size="sm"
                        label={column.label}
                        checked={isVisible}
                        disabled={locked}
                        onChange={() => toggleColumn(key)}
                      />
                    );
                  })}
                </div>
              </AriaDialog>
            </AriaPopover>
          </DialogTrigger>
        </div>
      )}
      <div className={styles.table}>
        <table>
          {!showToolbar && <caption>{caption}</caption>}
          <thead>
            <tr>
              {visibleColumns.map(({ column, index, key }) => {
                const canSort = rows.length > 0 && (column.sortable ?? sortable);
                const activeSort = sort?.index === index ? sort.direction : null;
                return (
                  <th
                    scope="col"
                    key={key}
                    data-number={column.numeric || undefined}
                    aria-sort={
                      canSort
                        ? activeSort === "asc"
                          ? "ascending"
                          : activeSort === "desc"
                            ? "descending"
                            : "none"
                        : undefined
                    }
                  >
                    {canSort ? (
                      <button
                        type="button"
                        className={styles.sortButton}
                        data-active={activeSort || undefined}
                        data-number={column.numeric || undefined}
                        data-no-press=""
                        onClick={() => toggleSort(index)}
                      >
                        <span>{column.label}</span>
                        <span className={styles.sortIcon} data-direction={activeSort ?? "none"}>
                          <Icon name={activeSort ? "arrow-upward" : "unfold-more"} size="sm" />
                        </span>
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {!rows.length && (
              <tr>
                <td colSpan={visibleColumns.length}>
                  <EmptyState message="目前沒有資料。" />
                </td>
              </tr>
            )}
            {sortedRows.map((row) => (
              <tr key={row.id}>
                {visibleColumns.map(({ column, index, key }, visualIndex) => {
                  const Cell = visualIndex === 0 ? "th" : "td";
                  return (
                    <Cell
                      key={key}
                      scope={visualIndex === 0 ? "row" : undefined}
                      data-number={column.numeric || undefined}
                    >
                      {row.cells[index] ?? "—"}
                    </Cell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function Progress({
  label,
  value,
  max = 100,
  size = "md",
}: {
  label: string;
  value: number | null;
  max?: number;
  size?: Size;
}) {
  const valid =
    value !== null &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isFinite(max) &&
    max > 0 &&
    value <= max;
  const ratio = valid ? value / max : 0;
  return (
    <div className={styles.progress} data-size={size}>
      <span>{label}</span>
      <span>{valid ? `${Math.round(ratio * 100)}%` : "—"}</span>
      {valid && (
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={value}
        >
          <span
            className={styles.progressFill}
            style={{ "--ratio": ratio } as CSSProperties}
          />
        </div>
      )}
    </div>
  );
}
