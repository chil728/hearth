import "@fontsource-variable/noto-sans-tc";
import "./globals.css";

import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { readTheme } from "@/features/workspace/appearance";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Hearth",
  description: "記錄每日收支，查看支出分類與近期行程。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#141415" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const theme = readTheme(jar.get("hearth-theme")?.value);
  const scale = jar.get("hearth-scale")?.value;
  return (
    <html
      lang="zh-Hant"
      data-theme={theme === "system" ? undefined : theme}
      data-scale={scale === "sm" || scale === "lg" ? scale : undefined}
    >
      <body>{children}</body>
    </html>
  );
}
