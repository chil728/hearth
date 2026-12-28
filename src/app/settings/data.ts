import type {
  SettingsAccountingPrefs,
  SettingsCalendarPrefs,
  SettingsDeviceSession,
  SettingsHousehold,
  SettingsMember,
  SettingsProfile,
} from "@/components/ui";

export const initialSettingsProfile: SettingsProfile = {
  id: "lin",
  name: "Tom",
  role: "管理員",
  email: "admin@example.com",
  phone: "0928-112-340",
  note: "家庭空間管理員",
};

export const initialSettingsHousehold: SettingsHousehold = {
  name: "家庭共享空間",
  timezone: "Asia/Taipei",
};

export const initialSettingsMembers: readonly SettingsMember[] = [
  {
    id: "lin",
    name: "Tom",
    email: "admin@example.com",
    role: "管理員",
    note: "家庭空間管理員",
  },
  {
    id: "an",
    name: "小安",
    email: "xiaoan@hearth.family",
    role: "成員",
    src: "/ui/aidan.svg",
    note: "週末出遊路線與餐點準備",
  },
  {
    id: "qing",
    name: "小晴",
    email: "xiaoqing@hearth.family",
    role: "成員",
    src: "/ui/luis.svg",
    note: "圖書館借還書與日常採買提醒",
  },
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

export const initialSettingsSessions: readonly SettingsDeviceSession[] = [
  {
    id: "desktop-chrome",
    device: "Windows 桌上型電腦，Chrome",
    location: "台北",
    lastActive: "目前使用中",
    current: true,
  },
  {
    id: "iphone-safari",
    device: "iPhone 16，Safari",
    location: "台北",
    lastActive: "2026/12/13 08:40",
  },
  {
    id: "ipad-app",
    device: "iPad Air，家庭客廳平板",
    location: "新北",
    lastActive: "2026/12/11 21:15",
  },
];
