"use client";

import { useId } from "react";
import { useAppearance } from "../foundations/use-appearance";
import { SegmentedControl } from "./fields";
import styles from "./theme.module.css";

const modes = [
  { value: "light", label: "淺色", icon: "light-mode-outline" },
  { value: "system", label: "跟隨系統", icon: "computer-outline" },
  { value: "dark", label: "深色", icon: "dark-mode-outline" },
] as const;

export type Theme = (typeof modes)[number]["value"];

const sampleDays = Array.from({ length: 21 }, (_, index) => index + 1);

function ThemeSample({ dark }: { dark?: boolean }) {
  return (
    <span className={styles.sample} data-dark={dark} aria-hidden="true">
      <span className={styles.sidebar}>
        <span />
        <span />
        <span />
      </span>
      <span className={styles.sheet}>
        <span className={styles.heading} />
        <span className={styles.days}>
          {sampleDays.map((day) => <span key={day} />)}
        </span>
      </span>
    </span>
  );
}

export function ThemeSwitch({
  value: theme,
  onChange,
  label = "預覽主題",
  sync = true,
  fullWidth = false,
  preview = false,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
  label?: string;
  sync?: boolean;
  fullWidth?: boolean;
  preview?: boolean;
}) {
  const name = useId();
  useAppearance(sync ? theme : undefined);

  if (preview) {
    return (
      <div role="radiogroup" aria-label={label} className={styles.choices}>
        {modes.map((mode) => (
          <label className={styles.choice} key={mode.value}>
            <span className={styles.frame}>
              {mode.value !== "dark" && <ThemeSample />}
              {mode.value !== "light" && <ThemeSample dark />}
            </span>
            <span className={styles.caption}>
              <input
                type="radio"
                name={name}
                value={mode.value}
                checked={mode.value === theme}
                onChange={() => onChange(mode.value)}
              />
              {mode.label}
            </span>
          </label>
        ))}
      </div>
    );
  }

  return (
    <div data-theme-preview={sync ? undefined : theme}>
      <SegmentedControl
        label={label}
        options={modes}
        fullWidth={fullWidth}
        value={theme}
        onChange={onChange}
        size="sm"
      />
    </div>
  );
}
