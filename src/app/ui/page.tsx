import type { Metadata } from "next";
import { cookies } from "next/headers";
import { readTheme } from "@/features/workspace/appearance";
import { Catalog } from "./catalog";

export const metadata: Metadata = {
  title: "UI 元件庫 | Hearth",
};

export default async function UIPage({ searchParams }: PageProps<"/ui">) {
  const { category } = await searchParams;
  const jar = await cookies();
  const size = jar.get("hearth-preview")?.value;
  return (
    <Catalog
      initialTheme={readTheme(jar.get("hearth-theme")?.value)}
      initialSize={size === "sm" || size === "lg" ? size : "md"}
      category={typeof category === "string" ? category : undefined}
    />
  );
}
