"use client";

import { Avatar, type Size } from "../../primitives/base";
import { Tooltip } from "../../primitives/tooltip";
import styles from "./avatar-group.module.css";

export type AvatarGroupItem = {
  id?: string;
  name: string;
  src?: string;
};

export type AvatarGroupProps = {
  items: readonly AvatarGroupItem[];
  size?: Size;
  max?: number;
};

export function AvatarGroup({ items, size = "sm", max }: AvatarGroupProps) {
  if (items.length === 0) return null;

  const limit = max && max > 0 ? max : items.length;
  const visible = items.slice(0, limit);
  const overflow = items.slice(limit);
  const moreNames = overflow.map((person) => person.name).join("、");

  return (
    <span className={styles.group} data-size={size}>
      {visible.map((person, index) => (
        <span
          key={person.id ?? `${person.name}-${index}`}
          className={styles.item}
        >
          <Tooltip label={person.name} />
          <Avatar name={person.name} src={person.src} size={size} />
        </span>
      ))}

      {overflow.length > 0 && (
        <span className={styles.item}>
          <Tooltip label={moreNames} />
          <span
            className={styles.more}
            data-size={size}
            role="img"
            aria-label={`另有 ${overflow.length} 位成員，${moreNames}`}
          >
            +{overflow.length}
          </span>
        </span>
      )}
    </span>
  );
}
