"use client";

import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Icon, IconButton, type Size } from "./base";
import styles from "./search.module.css";

export function SearchField({
  ref,
  label,
  value,
  onChange,
  shortcut = false,
  onSubmit,
  size = "md",
}: {
  ref?: Ref<{ focus: () => void }>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  shortcut?: boolean;
  onSubmit?: () => void;
  size?: Size;
}) {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), []);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent));
  }, []);

  useEffect(() => {
    if (!shortcut) return;
    function focus(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (document.querySelector('[role="dialog"],[role="listbox"],[role="menu"]')) return;

      const isModK =
        (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k";
      const isSlash =
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !(
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.matches("input,textarea,select"))
        );

      if (!isModK && !isSlash) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    }
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, [shortcut]);

  return (
    <div className={styles.search} data-size={size}>
      <Icon name="search" />
      <input
        ref={input}
        className={styles.searchInput}
        placeholder={label}
        aria-label={label}
        type="search"
        autoComplete="off"
        inputMode="search"
        value={value}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter" && value.trim() && onSubmit) {
            event.preventDefault();
            onSubmit();
          }
          if (event.key === "Escape" && value) {
            event.preventDefault();
            event.stopPropagation();
            onChange("");
          }
        }}
        onChange={(event) => onChange(event.target.value)}
        aria-keyshortcuts={shortcut ? "Control+K Meta+K" : undefined}
      />
      {value ? (
        <IconButton
          label="清除搜尋"
          size="sm"
          icon="close"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        />
      ) : (
        shortcut && (
          <kbd className={styles.keys}>
            {isMac ? <Icon name="keyboard-command-key" /> : "Ctrl"} K
          </kbd>
        )
      )}
    </div>
  );
}
