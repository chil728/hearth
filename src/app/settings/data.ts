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
  name: "林家豪",
  role: "管理員",
  email: "jiahao@hearth.family",
  phone: "0928-112-340",
  note: "家庭行事曆與帳務管理",
};

export const initialSettingsHousehold: SettingsHousehold = {
  name: "林家共享空間",
  timezone: "Asia/Taipei",
  inviteCode: "HRT-8429",
};

export const initialSettingsMembers: readonly SettingsMember[] = [
  {
    id: "lin",
    name: "林家豪",
    email: "jiahao@hearth.family",
    role: "管理員",
    note: "家庭行事曆與帳務管理",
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
  monthlyBudget: 45000,
  alertThreshold: 80,
  splitMethod: "equal",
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
