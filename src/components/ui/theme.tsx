"use client";

import { useEffect } from "react";
import { SegmentedControl } from "./fields";

const modes = [
  { value: "light", label: "淺色", icon: "light-mode-outline" },
  { value: "system", label: "跟隨系統", icon: "computer-outline" },
  { value: "dark", label: "深色", icon: "dark-mode-outline" },
] as const;

export type Theme = (typeof modes)[number]["value"];

export function ThemeSwitch({
  value: theme,
  onChange,
  label = "預覽主題",
  sync = true,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
  label?: string;
  sync?: boolean;
}) {
  useEffect(() => {
    if (!sync) return;
    const root = document.documentElement;
    if (theme === "system") {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = theme;
    }
    return () => {
      delete root.dataset.theme;
    };
  }, [sync, theme]);

  return (
    <div data-theme={sync ? theme : undefined}>
      <SegmentedControl
        label={label}
        options={modes}
        value={theme}
        onChange={onChange}
        size="sm"
      />
    </div>
  );
}
