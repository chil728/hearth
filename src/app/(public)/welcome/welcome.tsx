"use client";

import { WelcomeScreen, type NavbarItem, type Theme } from "@/components/ui";
import { rememberAppearance } from "@/features/workspace/appearance";
import { useState } from "react";

export function Welcome({ initialTheme, memberLinks }: {
  initialTheme: Theme;
  memberLinks?: NavbarItem[];
}) {
  const [theme, setTheme] = useState(initialTheme);
  return (
    <WelcomeScreen
      memberLinks={memberLinks}
      theme={theme}
      onThemeChange={(value) => {
        setTheme(value);
        rememberAppearance(value);
      }}
    />
  );
}
