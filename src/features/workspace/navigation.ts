import type { SidebarItem } from "@/components/ui";

export const workspaceNavItems: readonly SidebarItem[] = [
  {
    href: "/",
    label: "總覽",
    icon: "home-outline",
  },
  {
    href: "/calendar",
    label: "行事曆",
    icon: "calendar-month-outline",
  },
  {
    href: "/settings",
    label: "設定",
    icon: "settings-outline",
  },
];

const navTitles: Record<string, string> = {
  "/": "Overview",
  "/calendar": "Calendar",
  "/settings": "Settings",
  "/system": "System",
};
export function navigation(language: "en" | "zh-Hant", role: string) {
  const items: readonly SidebarItem[] =
    role === "管理員"
      ? [...workspaceNavItems, { href: "/system", label: "系統管理", icon: "computer-outline" }]
      : workspaceNavItems;
  return language === "en"
    ? items.map((item) => ({ ...item, label: navTitles[item.href] ?? item.label }))
    : items;
}
