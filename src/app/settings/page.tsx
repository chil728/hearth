import type { Metadata } from "next";
import type { SettingsSectionId } from "@/components/ui";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = {
  title: "設定 | Hearth",
};

const VALID_SECTIONS = new Set<SettingsSectionId>([
  "profile",
  "appearance",
  "security",
  "household",
  "calendar",
  "accounting",
]);

function parseSection(value: string | string[] | undefined): SettingsSectionId {
  if (typeof value === "string" && VALID_SECTIONS.has(value as SettingsSectionId)) {
    return value as SettingsSectionId;
  }
  return "profile";
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { section } = await searchParams;
  return <SettingsView initialSection={parseSection(section)} />;
}
