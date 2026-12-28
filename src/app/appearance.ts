import type { Theme, InsetShellScale } from "@/components/ui";

// Only these presentation values are needed before hydration. The account remains authoritative.
export function rememberAppearance(theme: Theme, scale?: InsetShellScale) {
  rememberDisplay("theme", theme);
  if (scale) rememberDisplay("scale", scale);
}

export function rememberDisplay(key: "theme" | "scale" | "preview", value: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  // biome-ignore lint/suspicious/noDocumentCookie: synchronously set a presentation value before navigation, including on HTTP loopback.
  document.cookie = `hearth-${key}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function readTheme(value?: string): Theme {
  return value === "dark" || value === "light" ? value : "system";
}
