import { requireLogin } from "@/server/auth";
import type { Metadata } from "next";
import { Overview } from "./overview";

export const metadata: Metadata = { title: "家庭總覽 | Hearth" };

export default async function HomePage({ searchParams }: PageProps<"/">) {
  await requireLogin();
  const { demo } = await searchParams;
  return <Overview demo={demo === "1"} />;
}
