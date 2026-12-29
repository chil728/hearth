import type {
  CalendarCategory,
  CalendarEvent,
  CalendarParticipant,
  InsetShellUser,
  SidebarItem,
} from "@/components/ui";

export const calendarUser: InsetShellUser = {
  name: "Tom",
  role: "管理員",
};

export const calendarNavItems: readonly SidebarItem[] = [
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
      ? [...calendarNavItems, { href: "/system", label: "系統管理", icon: "computer-outline" }]
      : calendarNavItems;
  return language === "en"
    ? items.map((item) => ({ ...item, label: navTitles[item.href] ?? item.label }))
    : items;
}

export const calendarCategories: readonly CalendarCategory[] = [
  { id: "general", label: "一般", color: "#64748B" },
  { id: "outing", label: "出遊聚餐", color: "#F97316" },
  { id: "chores", label: "雜事與採買", color: "#14B8A6" },
  { id: "anniversary", label: "重要紀念日", color: "#6366F1" },
  { id: "family", label: "家庭", color: "#0EA5E9" },
];

export const calendarParticipants: readonly CalendarParticipant[] = [
  {
    id: "an",
    name: "小安",
    role: "成員",
    src: "/ui/aidan.svg",
    phone: "0912-345-678",
    note: "負責週末出遊路線與餐點準備",
  },
  {
    id: "lin",
    name: "Tom",
    role: "管理員",
    phone: "0928-112-340",
    note: "行事曆與帳務管理",
  },
  {
    id: "qing",
    name: "小晴",
    role: "成員",
    src: "/ui/luis.svg",
    phone: "0935-667-891",
    note: "圖書館借還書與日常採買提醒",
  },
];

export const initialCalendarEvents: readonly CalendarEvent[] = [
  {
    id: "picnic",
    title: "河濱野餐",
    date: "2026-12-13",
    startTime: "09:30",
    endTime: "11:30",
    categoryId: "outing",
    place: "河濱公園草坪區",
    notes: "記得帶野餐墊、保溫水壺與餐盒",
    participantIds: ["an", "lin", "qing"],
    reminder: true,
    focusLevel: "quick",
  },
  {
    id: "library",
    title: "圖書館還書",
    date: "2026-12-13",
    startTime: "14:00",
    endTime: "15:00",
    categoryId: "chores",
    place: "市立圖書館總館",
    notes: "歸還三本繪本與兩本食譜",
    participantIds: ["qing"],
    reminder: false,
    focusLevel: "quick",
  },
  {
    id: "dinner",
    title: "家庭聚餐與年終行程討論",
    date: "2026-12-13",
    startTime: "18:00",
    endTime: "19:30",
    categoryId: "family",
    place: "家中餐廳",
    notes: "確認過年返鄉車票與圍爐菜單分工",
    participantIds: ["an", "lin", "qing"],
    reminder: true,
    focusLevel: "detail",
  },
  {
    id: "groceries",
    title: "生鮮採買",
    date: "2026-12-14",
    startTime: "10:00",
    endTime: "11:00",
    categoryId: "chores",
    place: "鄰近超市",
    participantIds: ["lin", "qing"],
    reminder: false,
    focusLevel: "quick",
  },
  {
    id: "dentist",
    title: "牙科定期檢查",
    date: "2026-12-15",
    startTime: "15:00",
    endTime: "16:30",
    categoryId: "family",
    place: "光華牙醫診所",
    notes: "攜帶健保卡與預約單",
    participantIds: ["an", "lin"],
    reminder: true,
    focusLevel: "detail",
  },
  {
    id: "birthday",
    title: "外婆生日",
    date: "2026-12-16",
    startTime: "09:00",
    endTime: "18:00",
    allDay: true,
    repeat: "monthly",
    categoryId: "anniversary",
    notes: "提前預訂水果蛋糕",
    participantIds: ["an", "lin", "qing"],
    reminder: true,
    focusLevel: "detail",
  },
  {
    id: "piano",
    title: "鋼琴練習與接送",
    date: "2026-12-17",
    startTime: "16:30",
    endTime: "18:00",
    repeat: "weekly",
    categoryId: "family",
    place: "社區音樂教室",
    participantIds: ["qing", "lin"],
    reminder: true,
    focusLevel: "quick",
  },
  {
    id: "walk",
    title: "公園散步",
    date: "2026-12-19",
    startTime: "09:30",
    endTime: "11:00",
    categoryId: "outing",
    place: "大安森林公園",
    participantIds: ["an", "qing"],
    reminder: false,
    focusLevel: "quick",
  },
];
