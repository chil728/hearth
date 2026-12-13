import type { Metadata } from "next";
import { Catalog } from "./catalog";

export const metadata: Metadata = {
  title: "UI 元件庫 | 家庭平台",
};

export default async function UIPage({ searchParams }: PageProps<"/ui">) {
  const { category } = await searchParams;
  return <Catalog category={typeof category === "string" ? category : undefined} />;
}
