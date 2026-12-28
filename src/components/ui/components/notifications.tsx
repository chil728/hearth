"use client";

import { useState } from "react";
import { Icon, IconButton } from "../primitives/base";
import { SegmentedControl } from "../primitives/fields";
import { scrollFadeRef } from "../foundations/scroll-fade";
import styles from "./notifications.module.css";

export type NotificationItem = {
  id: string;
  title: string;
  timeAgo: string;
  description?: string;
  unread?: boolean;
};

export type NotificationFilter = "unread" | "read";

export type NotificationListProps = {
  title?: string;
  items: readonly NotificationItem[];
  defaultFilter?: NotificationFilter;
  emptyUnreadMessage?: string;
  emptyReadMessage?: string;
  onItemClick?: (id: string) => void;
  onDismiss?: (id: string) => void;
  onMarkAllRead?: () => void;
  onClearRead?: () => void;
};

const filterOptions = [
  { value: "unread", label: "未讀" },
  { value: "read", label: "已讀" },
] as const satisfies readonly { value: NotificationFilter; label: string }[];

export function NotificationList({
  title = "通知",
  items,
  defaultFilter = "unread",
  emptyUnreadMessage = "目前沒有未讀通知。",
  emptyReadMessage = "目前沒有已讀通知。",
  onItemClick,
  onDismiss,
  onMarkAllRead,
  onClearRead,
}: NotificationListProps) {
  const [filter, setFilter] = useState<NotificationFilter>(defaultFilter);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const unreadCount = items.filter((item) => item.unread).length;
  const visible =
    filter === "unread"
      ? items.filter((item) => Boolean(item.unread))
      : items.filter((item) => !item.unread);

  const isUnreadTab = filter === "unread";
  const sweepHandler = isUnreadTab ? onMarkAllRead : onClearRead;
  const sweepLabel = isUnreadTab ? "全部標示已讀" : "清除已讀通知";
  const canSweep = visible.length > 0 && Boolean(sweepHandler);

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleWrap}>
          <span className={styles.title}>{title}</span>
          {unreadCount > 0 && <span className={styles.count}>{unreadCount}</span>}
        </div>
        <div className={styles.headerControls}>
          {sweepHandler && (
            <IconButton
              size="sm"
              icon="cleaning-services-outline"
              label={sweepLabel}
              disabled={!canSweep}
              onClick={() => sweepHandler()}
            />
          )}
          <SegmentedControl
            label="通知狀態"
            size="sm"
            options={filterOptions}
            value={filter}
            onChange={setFilter}
          />
        </div>
      </div>

      {visible.length > 0 ? (
        <ul
          ref={scrollFadeRef}
          className={styles.list}
          aria-label={title}
          onPointerLeave={() => setHoveredId(null)}
        >
          {visible.map((item) => (
            <li
              key={item.id}
              className={styles.row}
              data-unread={item.unread || undefined}
              data-dismissible={onDismiss ? "true" : undefined}
              data-hovered={hoveredId === item.id || undefined}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") setHoveredId(item.id);
              }}
              onPointerMove={(e) => {
                if (e.pointerType !== "touch" && hoveredId !== item.id) {
                  setHoveredId(item.id);
                }
              }}
              onPointerLeave={() =>
                setHoveredId((prev) => (prev === item.id ? null : prev))
              }
            >
              <button
                type="button"
                className={styles.rowMain}
                data-no-press=""
                onClick={() => onItemClick?.(item.id)}
              >
                {item.unread && <span className={styles.dot} aria-hidden="true" />}
                <span className={styles.body}>
                  <span className={styles.rowHead}>
                    <span className={styles.rowTitle}>{item.title}</span>
                    <span className={styles.rowTime}>{item.timeAgo}</span>
                  </span>
                  {item.description && (
                    <span className={styles.rowDescription}>{item.description}</span>
                  )}
                </span>
              </button>
              {onDismiss && (
                <span className={styles.dismiss}>
                  <IconButton
                    size="sm"
                    icon="close"
                    label={`移除「${item.title}」`}
                    onClick={() => onDismiss(item.id)}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty} role="status">
          <Icon name="notifications-outline" />
          <span className={styles.emptyText}>
            {isUnreadTab ? emptyUnreadMessage : emptyReadMessage}
          </span>
        </div>
      )}
    </div>
  );
}
