"use client";

import { useEffect } from "react";

// The server reads the same attributes from cookies on first paint. Do not
// clear a previous page's appearance while its successor is still loading.
export function useAppearance(theme?: "system" | "light" | "dark", scale?: "sm" | "md" | "lg") {
  useEffect(() => {
    const { dataset } = document.documentElement;
    if (theme === "system") delete dataset.theme;
    else if (theme) dataset.theme = theme;
    if (scale === "md") delete dataset.scale;
    else if (scale) dataset.scale = scale;
  }, [theme, scale]);
}
