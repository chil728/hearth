import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { identity } from "@/server/auth";
import { SystemView } from "./system-view";

export const metadata: Metadata = { title: "系統管理 | Hearth" };

export default async function SystemPage() {
  const who = await identity();
  if (!who) redirect("/login");
  if (who.user.role !== "管理員") redirect("/");
  return <SystemView />;
}
