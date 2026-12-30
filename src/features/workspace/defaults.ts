import type { CalendarCategory, SettingsAccountingPrefs, SettingsCalendarPrefs } from "@/components/ui";

export const calendarCategories: readonly CalendarCategory[] = [
  { id: "general", label: "一般", color: "#64748B" },
  { id: "outing", label: "出遊聚餐", color: "#F97316" },
  { id: "chores", label: "雜事與採買", color: "#14B8A6" },
  { id: "anniversary", label: "重要紀念日", color: "#6366F1" },
  { id: "family", label: "家庭", color: "#0EA5E9" },
];

export const initialSettingsCalendarPrefs: SettingsCalendarPrefs = {
  weekStart: "sun",
  showWeekends: true,
  density: "comfortable",
  startHour: 7,
  endHour: 21,
  notificationChannel: "push",
  advanceMinutes: 15,
  instantChangeAlert: true,
  weeklyDigest: false,
};

export const initialSettingsAccountingPrefs: SettingsAccountingPrefs = {
  currency: "TWD",
  settlementDay: 1,
  monthlyBudget: 0,
  alertThreshold: 80,
  monthEndReminder: true,
};
