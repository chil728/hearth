import { requireLogin } from "@/server/auth/session";
import type { Metadata } from "next";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = {
  title: "設定 | Hearth",
};

export default async function SettingsPage() {
  await requireLogin();
  return <SettingsView />;
}
