"use client";

import {
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Avatar, Badge, Button, IconButton, Text } from "./base";
import { Dialog, EmptyState, useToast } from "./feedback";
import { Form, SegmentedControl, Switch, TextArea, TextField } from "./fields";
import { NumberField, Slider } from "./inputs";
import {
  type InsetShellLanguage,
  type InsetShellScale,
  type InsetSidebarMode,
  useInsetSidebar,
} from "./inset-shell";
import { Card } from "./layout";
import { Disclosure } from "./navigation";
import { DropdownMenu, Select } from "./pickers";
import { SearchField } from "./search";
import { type Theme, ThemeSwitch } from "./theme";
import styles from "./settings-workspace.module.css";

export type SettingsSectionId =
  | "profile"
  | "appearance"
  | "security"
  | "household"
  | "calendar"
  | "accounting";

export type SettingsProfile = {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  src?: string;
  note: string;
};

export type SettingsMember = {
  id: string;
  name: string;
  email: string;
  role: string;
  src?: string;
  note?: string;
};

export type SettingsHousehold = {
  name: string;
  timezone: string;
  inviteCode: string;
};

export type SettingsCalendarPrefs = {
  weekStart: "sun" | "mon";
  showWeekends: boolean;
  density: "compact" | "comfortable";
  startHour: number;
  endHour: number;
  notificationChannel: "push" | "email" | "both" | "in-app";
  advanceMinutes: number;
  instantChangeAlert: boolean;
  weeklyDigest: boolean;
};

export type SettingsAccountingPrefs = {
  currency: "TWD" | "USD" | "JPY" | "HKD";
  settlementDay: number;
  monthlyBudget: number;
  alertThreshold: number;
  splitMethod: "equal" | "ratio" | "payer";
  monthEndReminder: boolean;
};

export type SettingsDeviceSession = {
  id: string;
  device: string;
  location: string;
  lastActive: string;
  current?: boolean;
};

export type SettingsWorkspaceProps = {
  initialSection?: SettingsSectionId;
  section?: SettingsSectionId;
  onSectionChange?: (section: SettingsSectionId) => void;
  profile: SettingsProfile;
  household: SettingsHousehold;
  members: readonly SettingsMember[];
  calendarPrefs: SettingsCalendarPrefs;
  accountingPrefs: SettingsAccountingPrefs;
  sessions: readonly SettingsDeviceSession[];
  twoFactorEnabled?: boolean;
  timeFormat?: "24h" | "12h";
  theme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  scale?: InsetShellScale;
  onScaleChange?: (scale: InsetShellScale) => void;
  language?: InsetShellLanguage;
  onLanguageChange?: (language: InsetShellLanguage) => void;
  sidebarMode?: InsetSidebarMode;
  onSidebarModeChange?: (mode: InsetSidebarMode) => void;
  query?: string;
  onQueryChange?: (query: string) => void;
  onProfileSave?: (profile: SettingsProfile) => void;
  onHouseholdSave?: (household: SettingsHousehold) => void;
  onCalendarSave?: (prefs: SettingsCalendarPrefs) => void;
  onAccountingSave?: (prefs: SettingsAccountingPrefs) => void;
  embedded?: boolean;
};

type NavGroup = {
  id: string;
  label: string;
  items: readonly { id: SettingsSectionId; label: string }[];
};

const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "personal",
    label: "個人",
    items: [
      { id: "profile", label: "個人資料" },
      { id: "appearance", label: "外觀與介面" },
      { id: "security", label: "帳號與安全" },
    ],
  },
  {
    id: "space",
    label: "家庭空間",
    items: [
      { id: "household", label: "空間與成員" },
      { id: "calendar", label: "行事曆與提醒" },
      { id: "accounting", label: "記帳偏好" },
    ],
  },
];

const ALL_SECTIONS = NAV_GROUPS.flatMap((group) => group.items);

const AVATAR_PRESETS: readonly { id: string; label: string; src?: string }[] = [
  { id: "initial", label: "使用姓名首字" },
  { id: "aidan", label: "插畫頭像一", src: "/ui/aidan.svg" },
  { id: "luis", label: "插畫頭像二", src: "/ui/luis.svg" },
];

const TIMEZONE_OPTIONS = [
  { value: "Asia/Taipei", label: "台北（UTC+8）" },
  { value: "Asia/Tokyo", label: "東京（UTC+9）" },
  { value: "Asia/Singapore", label: "新加坡（UTC+8）" },
  { value: "Europe/London", label: "倫敦（UTC+0）" },
  { value: "America/Los_Angeles", label: "舊金山（UTC-8）" },
] as const;

const ROLE_OPTIONS = [
  { value: "管理員", label: "管理員" },
  { value: "成員", label: "成員" },
  { value: "訪客", label: "訪客" },
] as const;

const WEEK_START_OPTIONS = [
  { value: "sun", label: "週日" },
  { value: "mon", label: "週一" },
] as const;

const DENSITY_OPTIONS = [
  { value: "compact", label: "精簡" },
  { value: "comfortable", label: "標準" },
] as const;

const START_HOUR_OPTIONS = [
  { value: "0", label: "00:00" },
  { value: "5", label: "05:00" },
  { value: "6", label: "06:00" },
  { value: "7", label: "07:00" },
  { value: "8", label: "08:00" },
  { value: "9", label: "09:00" },
  { value: "10", label: "10:00" },
] as const;

const END_HOUR_OPTIONS = [
  { value: "17", label: "17:00" },
  { value: "18", label: "18:00" },
  { value: "19", label: "19:00" },
  { value: "20", label: "20:00" },
  { value: "21", label: "21:00" },
  { value: "22", label: "22:00" },
  { value: "23", label: "23:00" },
] as const;

const CHANNEL_OPTIONS = [
  { value: "push", label: "裝置推播" },
  { value: "email", label: "電子郵件" },
  { value: "both", label: "推播與信件" },
  { value: "in-app", label: "僅站內提示" },
] as const;

const CURRENCY_OPTIONS = [
  { value: "TWD", label: "新台幣（TWD）" },
  { value: "USD", label: "美元（USD）" },
  { value: "JPY", label: "日圓（JPY）" },
  { value: "HKD", label: "港幣（HKD）" },
] as const;

const SPLIT_OPTIONS = [
  { value: "equal", label: "均分" },
  { value: "ratio", label: "依比例" },
  { value: "payer", label: "紀錄者全額" },
] as const;

const SCALE_OPTIONS = [
  { value: "sm", label: "較小" },
  { value: "md", label: "標準" },
  { value: "lg", label: "較大" },
] as const satisfies readonly { value: InsetShellScale; label: string }[];

const SCALE_LABELS: Record<InsetShellScale, string> = {
  sm: "較小",
  md: "標準",
  lg: "較大",
};

const LANGUAGE_OPTIONS = [
  { value: "zh-Hant", label: "繁體中文" },
  { value: "en", label: "English" },
] as const satisfies readonly { value: InsetShellLanguage; label: string }[];

const SIDEBAR_MODE_OPTIONS = [
  { value: "expanded", label: "展開", icon: "left-panel-open-outline" },
  { value: "icon", label: "圖示", icon: "dock-to-left-outline" },
  { value: "hidden", label: "隱藏", icon: "left-panel-close-outline" },
] as const satisfies readonly {
  value: InsetSidebarMode;
  label: string;
  icon: "left-panel-open-outline" | "dock-to-left-outline" | "left-panel-close-outline";
}[];

const TIME_FORMAT_OPTIONS = [
  { value: "24h", label: "24 小時制" },
  { value: "12h", label: "12 小時制" },
] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CURRENCY_FORMATTER: Record<SettingsAccountingPrefs["currency"], string> = {
  TWD: "NT$",
  USD: "US$",
  JPY: "¥",
  HKD: "HK$",
};

function generateInviteCode(previous: string) {
  const digits = Math.floor(1000 + Math.random() * 9000);
  const candidate = `HRT-${digits}`;
  return candidate === previous ? `HRT-${((digits + 137) % 9000) + 1000}` : candidate;
}

type SearchableRow = {
  id: string;
  section: SettingsSectionId;
  keywords: string;
  node: ReactNode;
};

export function SettingsWorkspace({
  initialSection = "profile",
  section: controlledSection,
  onSectionChange,
  profile: initialProfile,
  household: initialHousehold,
  members: initialMembers,
  calendarPrefs: initialCalendarPrefs,
  accountingPrefs: initialAccountingPrefs,
  sessions: initialSessions,
  twoFactorEnabled: initialTwoFactor = true,
  timeFormat: initialTimeFormat = "24h",
  theme: controlledTheme,
  onThemeChange,
  scale: controlledScale,
  onScaleChange,
  language: controlledLanguage,
  onLanguageChange,
  sidebarMode: controlledSidebarMode,
  onSidebarModeChange,
  query: controlledQuery,
  onQueryChange,
  onProfileSave,
  onHouseholdSave,
  onCalendarSave,
  onAccountingSave,
  embedded = false,
}: SettingsWorkspaceProps) {
  const uid = useId();
  const insetSidebar = useInsetSidebar();
  const inShell = Boolean(insetSidebar);
  const { notify, toast } = useToast();

  // Active section
  const [uncontrolledSection, setUncontrolledSection] =
    useState<SettingsSectionId>(initialSection);
  const activeSection = controlledSection ?? uncontrolledSection;

  function selectSection(next: SettingsSectionId) {
    if (controlledSection === undefined) {
      setUncontrolledSection(next);
    }
    onSectionChange?.(next);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  // Search query
  const [uncontrolledQuery, setUncontrolledQuery] = useState("");
  const query = controlledQuery ?? uncontrolledQuery;
  function updateQuery(next: string) {
    if (controlledQuery === undefined) {
      setUncontrolledQuery(next);
    }
    onQueryChange?.(next);
  }
  const trimmedQuery = query.trim().toLowerCase();

  // Live appearance controls
  const [uncontrolledTheme, setUncontrolledTheme] = useState<Theme>("system");
  const theme = controlledTheme ?? uncontrolledTheme;
  function handleThemeChange(next: Theme) {
    if (controlledTheme === undefined) {
      setUncontrolledTheme(next);
    }
    onThemeChange?.(next);
  }

  const [uncontrolledScale, setUncontrolledScale] = useState<InsetShellScale>("md");
  const scale = controlledScale ?? uncontrolledScale;
  function handleScaleChange(next: InsetShellScale) {
    if (controlledScale === undefined) {
      setUncontrolledScale(next);
    }
    onScaleChange?.(next);
    notify(`顯示大小已切換為${SCALE_LABELS[next]}`);
  }

  useEffect(() => {
    if (inShell || embedded) return;
    const root = document.documentElement;
    if (scale === "md") {
      delete root.dataset.scale;
    } else {
      root.dataset.scale = scale;
    }
    return () => {
      delete root.dataset.scale;
    };
  }, [embedded, inShell, scale]);

  const [uncontrolledLanguage, setUncontrolledLanguage] =
    useState<InsetShellLanguage>("zh-Hant");
  const language = controlledLanguage ?? uncontrolledLanguage;
  function handleLanguageChange(next: InsetShellLanguage) {
    if (controlledLanguage === undefined) {
      setUncontrolledLanguage(next);
    }
    onLanguageChange?.(next);
  }

  const [uncontrolledSidebarMode, setUncontrolledSidebarMode] =
    useState<InsetSidebarMode>("expanded");
  const sidebarMode = controlledSidebarMode ?? insetSidebar?.mode ?? uncontrolledSidebarMode;
  function handleSidebarModeChange(next: InsetSidebarMode) {
    if (controlledSidebarMode === undefined) {
      setUncontrolledSidebarMode(next);
    }
    insetSidebar?.setMode(next);
    onSidebarModeChange?.(next);
  }

  const [timeFormat, setTimeFormat] = useState<"24h" | "12h">(initialTimeFormat);

  // Saved snapshots & editable drafts
  const [savedProfile, setSavedProfile] = useState<SettingsProfile>(initialProfile);
  const [draftProfile, setDraftProfile] = useState<SettingsProfile>(initialProfile);
  const [profileErrors, setProfileErrors] = useState<{ name?: string; email?: string }>({});

  const [savedHousehold, setSavedHousehold] = useState<SettingsHousehold>(initialHousehold);
  const [draftHousehold, setDraftHousehold] = useState<SettingsHousehold>(initialHousehold);
  const [householdError, setHouseholdError] = useState<string>();

  const [members, setMembers] = useState<readonly SettingsMember[]>(initialMembers);

  const [savedCalendar, setSavedCalendar] =
    useState<SettingsCalendarPrefs>(initialCalendarPrefs);
  const [draftCalendar, setDraftCalendar] =
    useState<SettingsCalendarPrefs>(initialCalendarPrefs);

  const [savedAccounting, setSavedAccounting] =
    useState<SettingsAccountingPrefs>(initialAccountingPrefs);
  const [draftAccounting, setDraftAccounting] =
    useState<SettingsAccountingPrefs>(initialAccountingPrefs);

  // Security states
  const [twoFactor, setTwoFactor] = useState(initialTwoFactor);
  const [sessions, setSessions] = useState<readonly SettingsDeviceSession[]>(initialSessions);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  // Dialog states
  const [regenOpen, setRegenOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("成員");
  const [inviteErrors, setInviteErrors] = useState<{ name?: string; email?: string }>({});
  const [removingMember, setRemovingMember] = useState<SettingsMember | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveConfirmText, setLeaveConfirmText] = useState("");

  // Sliding sub-nav indicator
  const navRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [animated, setAnimated] = useState(false);

  useLayoutEffect(() => {
    const list = navRef.current;
    if (!list || trimmedQuery) {
      setIndicator(null);
      return;
    }

    const measure = () => {
      const btn = list.querySelector<HTMLElement>(`[data-section="${activeSection}"]`);
      if (!btn) {
        setIndicator(null);
        return;
      }
      const listRect = list.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const nextTop = Math.round(btnRect.top - listRect.top);
      const nextHeight = Math.round(btnRect.height);
      setIndicator((prev) => {
        if (prev && (prev.top !== nextTop || prev.height !== nextHeight)) {
          setAnimated(true);
        }
        return { top: nextTop, height: nextHeight };
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeSection, trimmedQuery]);

  // Dirty checks
  const profileDirty =
    draftProfile.name !== savedProfile.name ||
    draftProfile.email !== savedProfile.email ||
    draftProfile.phone !== savedProfile.phone ||
    draftProfile.note !== savedProfile.note ||
    (draftProfile.src ?? "") !== (savedProfile.src ?? "");

  const householdDirty =
    draftHousehold.name !== savedHousehold.name ||
    draftHousehold.timezone !== savedHousehold.timezone;

  const calendarDirty =
    draftCalendar.weekStart !== savedCalendar.weekStart ||
    draftCalendar.showWeekends !== savedCalendar.showWeekends ||
    draftCalendar.density !== savedCalendar.density ||
    draftCalendar.startHour !== savedCalendar.startHour ||
    draftCalendar.endHour !== savedCalendar.endHour ||
    draftCalendar.notificationChannel !== savedCalendar.notificationChannel ||
    draftCalendar.advanceMinutes !== savedCalendar.advanceMinutes ||
    draftCalendar.instantChangeAlert !== savedCalendar.instantChangeAlert ||
    draftCalendar.weeklyDigest !== savedCalendar.weeklyDigest;

  const accountingDirty =
    draftAccounting.currency !== savedAccounting.currency ||
    draftAccounting.settlementDay !== savedAccounting.settlementDay ||
    draftAccounting.monthlyBudget !== savedAccounting.monthlyBudget ||
    draftAccounting.alertThreshold !== savedAccounting.alertThreshold ||
    draftAccounting.splitMethod !== savedAccounting.splitMethod ||
    draftAccounting.monthEndReminder !== savedAccounting.monthEndReminder;

  const anyDirty = profileDirty || householdDirty || calendarDirty || accountingDirty;

  function saveAllChanges() {
    let hasError = false;
    const nextProfileErrors: { name?: string; email?: string } = {};

    if (!draftProfile.name.trim()) {
      nextProfileErrors.name = "請輸入顯示名稱。";
      hasError = true;
    }
    if (!EMAIL_PATTERN.test(draftProfile.email.trim())) {
      nextProfileErrors.email = "請輸入有效的電子郵件地址。";
      hasError = true;
    }
    setProfileErrors(nextProfileErrors);

    if (!draftHousehold.name.trim()) {
      setHouseholdError("請輸入空間名稱。");
      hasError = true;
    } else {
      setHouseholdError(undefined);
    }

    if (hasError) {
      notify("請先修正標示錯誤的欄位。", "danger");
      return;
    }

    const cleanProfile: SettingsProfile = {
      ...draftProfile,
      name: draftProfile.name.trim(),
      email: draftProfile.email.trim(),
      phone: draftProfile.phone.trim(),
      note: draftProfile.note.trim(),
    };
    const cleanHousehold: SettingsHousehold = {
      ...draftHousehold,
      name: draftHousehold.name.trim(),
    };

    if (profileDirty) {
      setSavedProfile(cleanProfile);
      setDraftProfile(cleanProfile);
      setMembers((prev) =>
        prev.map((member) =>
          member.id === cleanProfile.id
            ? {
                ...member,
                name: cleanProfile.name,
                email: cleanProfile.email,
                src: cleanProfile.src,
                note: cleanProfile.note,
              }
            : member,
        ),
      );
      onProfileSave?.(cleanProfile);
    }

    if (householdDirty) {
      setSavedHousehold(cleanHousehold);
      setDraftHousehold(cleanHousehold);
      onHouseholdSave?.(cleanHousehold);
    }

    if (calendarDirty) {
      setSavedCalendar(draftCalendar);
      onCalendarSave?.(draftCalendar);
    }

    if (accountingDirty) {
      setSavedAccounting(draftAccounting);
      onAccountingSave?.(draftAccounting);
    }

    notify("已儲存設定變更", "success");
  }

  function discardAllChanges() {
    setDraftProfile(savedProfile);
    setDraftHousehold(savedHousehold);
    setDraftCalendar(savedCalendar);
    setDraftAccounting(savedAccounting);
    setProfileErrors({});
    setHouseholdError(undefined);
    notify("已捨棄未儲存的變更");
  }

  // Invite code actions
  async function copyInviteCode() {
    try {
      await navigator.clipboard.writeText(draftHousehold.inviteCode);
      notify(`已複製邀請碼 ${draftHousehold.inviteCode}`, "success");
    } catch {
      notify(`邀請碼為 ${draftHousehold.inviteCode}`, "info");
    }
  }

  function confirmRegenerateCode() {
    const nextCode = generateInviteCode(draftHousehold.inviteCode);
    const updated = { ...savedHousehold, inviteCode: nextCode };
    setSavedHousehold(updated);
    setDraftHousehold((prev) => ({ ...prev, inviteCode: nextCode }));
    onHouseholdSave?.(updated);
    setRegenOpen(false);
    notify(`已更新家庭邀請碼為 ${nextCode}`, "success");
  }

  // Member actions
  function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = inviteName.trim();
    const trimmedEmail = inviteEmail.trim();
    const nextErrors: { name?: string; email?: string } = {};

    if (!trimmedName) {
      nextErrors.name = "請輸入成員名稱。";
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "請輸入有效的電子郵件地址。";
    } else if (members.some((m) => m.email.toLowerCase() === trimmedEmail.toLowerCase())) {
      nextErrors.email = "此電子郵件已在家庭成員名單中。";
    }

    setInviteErrors(nextErrors);
    if (nextErrors.name || nextErrors.email) return;

    const created: SettingsMember = {
      id: `member-${Date.now()}`,
      name: trimmedName,
      email: trimmedEmail,
      role: inviteRole,
      note: "已寄出空間邀請",
    };
    setMembers((prev) => [...prev, created]);
    setInviteName("");
    setInviteEmail("");
    setInviteRole("成員");
    setInviteErrors({});
    setInviteOpen(false);
    notify(`已邀請 ${trimmedName} 加入家庭空間`, "success");
  }

  function handleRoleChange(member: SettingsMember, nextRole: string) {
    if (member.role === nextRole) return;
    if (member.role === "管理員" && nextRole !== "管理員") {
      const adminCount = members.filter((m) => m.role === "管理員").length;
      if (adminCount <= 1) {
        notify("家庭空間至少需要保留一位管理員。", "warning");
        return;
      }
    }
    setMembers((prev) =>
      prev.map((item) => (item.id === member.id ? { ...item, role: nextRole } : item)),
    );
    if (member.id === draftProfile.id) {
      setDraftProfile((prev) => ({ ...prev, role: nextRole }));
      setSavedProfile((prev) => ({ ...prev, role: nextRole }));
    }
    notify(`已將 ${member.name} 的角色更新為「${nextRole}」`, "success");
  }

  function confirmRemoveMember() {
    if (!removingMember) return;
    const removed = removingMember;
    setMembers((prev) => prev.filter((item) => item.id !== removed.id));
    setRemovingMember(null);
    notify(`已移除成員 ${removed.name}`, {
      tone: "info",
      duration: 6000,
      action: {
        label: "復原",
        onClick: () => {
          setMembers((prev) => [...prev, removed]);
          notify(`已復原成員 ${removed.name}`, "success");
        },
      },
    });
  }

  // Password change
  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: { current?: string; next?: string; confirm?: string } = {};
    if (!currentPassword) {
      nextErrors.current = "請輸入目前密碼。";
    }
    if (newPassword.length < 8) {
      nextErrors.next = "新密碼至少需要 8 個字元。";
    } else if (newPassword === currentPassword) {
      nextErrors.next = "新密碼不可與目前密碼相同。";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirm = "兩次輸入的新密碼不一致。";
    }
    setPasswordErrors(nextErrors);
    if (nextErrors.current || nextErrors.next || nextErrors.confirm) return;

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordErrors({});
    notify("已更新登入密碼", "success");
  }

  // Session & export actions
  function signOutSession(session: SettingsDeviceSession) {
    setSessions((prev) => prev.filter((item) => item.id !== session.id));
    notify(`已登出 ${session.device}`, "success");
  }

  function signOutOtherSessions() {
    const others = sessions.filter((item) => !item.current);
    if (others.length === 0) return;
    setSessions((prev) => prev.filter((item) => item.current));
    notify(`已登出其他 ${others.length} 台裝置`, "success");
  }

  function exportSettingsJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      household: savedHousehold,
      profile: savedProfile,
      members,
      calendar: savedCalendar,
      accounting: savedAccounting,
      appearance: { theme, scale, language, sidebarMode, timeFormat },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hearth-settings.json";
    link.click();
    URL.revokeObjectURL(url);
    notify("已匯出家庭設定備份", "success");
  }

  // Calendar hour updates
  function updateStartHour(next: string | null) {
    if (!next) return;
    const hour = Number(next);
    if (Number.isNaN(hour)) return;
    setDraftCalendar((prev) => ({
      ...prev,
      startHour: hour,
      endHour: prev.endHour <= hour ? Math.min(23, hour + 1) : prev.endHour,
    }));
  }

  function updateEndHour(next: string | null) {
    if (!next) return;
    const hour = Number(next);
    if (Number.isNaN(hour)) return;
    setDraftCalendar((prev) => ({
      ...prev,
      endHour: hour,
      startHour: prev.startHour >= hour ? Math.max(0, hour - 1) : prev.startHour,
    }));
  }

  // Reusable setting rows (also indexed for instant cross-section search)
  const profileRows: SearchableRow[] = [
    {
      id: "profile-name",
      section: "profile",
      keywords: "顯示名稱 姓名 個人資料 profile name",
      node: (
        <div key="profile-name" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>顯示名稱</strong>
            <Text muted small>
              顯示於行事曆參與者、記帳紀錄與側邊欄。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-profile-name`}
              label="顯示名稱"
              size="sm"
              value={draftProfile.name}
              error={profileErrors.name}
              onChange={(event) => {
                setDraftProfile((prev) => ({ ...prev, name: event.target.value }));
                if (profileErrors.name) setProfileErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "profile-email",
      section: "profile",
      keywords: "電子郵件 信箱 email 聯絡",
      node: (
        <div key="profile-email" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>電子郵件</strong>
            <Text muted small>
              用於登入帳號與接收行程摘要信件。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-profile-email`}
              label="電子郵件"
              type="email"
              size="sm"
              value={draftProfile.email}
              error={profileErrors.email}
              onChange={(event) => {
                setDraftProfile((prev) => ({ ...prev, email: event.target.value }));
                if (profileErrors.email)
                  setProfileErrors((prev) => ({ ...prev, email: undefined }));
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "profile-phone",
      section: "profile",
      keywords: "聯絡電話 手機 電話 phone",
      node: (
        <div key="profile-phone" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>聯絡電話</strong>
            <Text muted small>
              僅供同空間家庭成員檢視。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-profile-phone`}
              label="聯絡電話"
              type="tel"
              size="sm"
              placeholder="0912-345-678"
              value={draftProfile.phone}
              onChange={(event) =>
                setDraftProfile((prev) => ({ ...prev, phone: event.target.value }))
              }
            />
          </div>
        </div>
      ),
    },
    {
      id: "profile-note",
      section: "profile",
      keywords: "個人備註 分工 簡介 note",
      node: (
        <div key="profile-note" className={`${styles.row} ${styles.rowTop}`}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>個人備註</strong>
            <Text muted small>
              可填寫負責事項或日常聯絡說明。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextArea
              id={`${uid}-profile-note`}
              label="個人備註"
              size="sm"
              rows={2}
              value={draftProfile.note}
              onChange={(event) =>
                setDraftProfile((prev) => ({ ...prev, note: event.target.value }))
              }
            />
          </div>
        </div>
      ),
    },
  ];

  const appearanceRows: SearchableRow[] = [
    {
      id: "appearance-theme",
      section: "appearance",
      keywords: "外觀 主題 深色 淺色 跟隨系統 theme dark light",
      node: (
        <div key="appearance-theme" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>外觀主題</strong>
            <Text muted small>
              選擇淺色、深色或跟隨裝置設定。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <ThemeSwitch
              label="外觀主題"
              value={theme}
              onChange={handleThemeChange}
              sync={!inShell && !embedded}
            />
          </div>
        </div>
      ),
    },
    {
      id: "appearance-scale",
      section: "appearance",
      keywords: "顯示大小 字體大小 介面大小 較小 標準 較大 scale font size",
      node: (
        <div key="appearance-scale" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>顯示大小</strong>
            <Text muted small>
              調整全站文字與控制項的顯示比例。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="顯示大小"
              size="sm"
              options={SCALE_OPTIONS}
              value={scale}
              onChange={handleScaleChange}
            />
          </div>
        </div>
      ),
    },
    {
      id: "appearance-language",
      section: "appearance",
      keywords: "語言 介面語言 繁體中文 english language",
      node: (
        <div key="appearance-language" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>介面語言</strong>
            <Text muted small>
              控制選單、日期與系統訊息的顯示語言。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="介面語言"
              size="sm"
              options={LANGUAGE_OPTIONS}
              value={language}
              onChange={handleLanguageChange}
            />
          </div>
        </div>
      ),
    },
    {
      id: "appearance-sidebar",
      section: "appearance",
      keywords: "側邊欄 側欄 展開 圖示 隱藏 sidebar",
      node: (
        <div key="appearance-sidebar" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>側邊欄顯示模式</strong>
            <Text muted small>
              寬螢幕可切換展開、精簡圖示列或隱藏，按 Ctrl + B 也可快速收合。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="側邊欄顯示模式"
              size="sm"
              options={SIDEBAR_MODE_OPTIONS}
              value={sidebarMode}
              onChange={handleSidebarModeChange}
            />
          </div>
        </div>
      ),
    },
    {
      id: "appearance-time-format",
      section: "appearance",
      keywords: "時間格式 24 小時制 12 小時制 time format",
      node: (
        <div key="appearance-time-format" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>時間格式</strong>
            <Text muted small>
              決定行事曆時間軸與提醒通知的顯示方式。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="時間格式"
              size="sm"
              options={TIME_FORMAT_OPTIONS}
              value={timeFormat}
              onChange={(next) => {
                setTimeFormat(next);
                notify(`已切換為${next === "24h" ? " 24 小時制" : " 12 小時制"}`);
              }}
            />
          </div>
        </div>
      ),
    },
  ];

  const householdRows: SearchableRow[] = [
    {
      id: "household-name",
      section: "household",
      keywords: "空間名稱 家庭名稱 共享空間 household space name",
      node: (
        <div key="household-name" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>空間名稱</strong>
            <Text muted small>
              顯示於側邊欄與新成員邀請訊息中。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-space-name`}
              label="空間名稱"
              size="sm"
              value={draftHousehold.name}
              error={householdError}
              onChange={(event) => {
                setDraftHousehold((prev) => ({ ...prev, name: event.target.value }));
                if (householdError) setHouseholdError(undefined);
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "household-timezone",
      section: "household",
      keywords: "時區 台北 地區 timezone",
      node: (
        <div key="household-timezone" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>空間時區</strong>
            <Text muted small>
              用於計算全天行程與每日提醒寄送時間。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <Select
              label="空間時區"
              size="sm"
              value={draftHousehold.timezone}
              options={TIMEZONE_OPTIONS}
              onChange={(val) => {
                if (val) setDraftHousehold((prev) => ({ ...prev, timezone: val }));
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "household-invite-code",
      section: "household",
      keywords: "家庭邀請碼 邀請碼 複製 加入 invite code",
      node: (
        <div key="household-invite-code" className={`${styles.row} ${styles.rowWideControl}`}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>家庭邀請碼</strong>
            <Text muted small>
              家人可在登入頁輸入此代碼加入共享空間。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <code className={styles.inviteCode}>{draftHousehold.inviteCode}</code>
            <Button size="sm" variant="outline" icon="content-copy" onClick={copyInviteCode}>
              複製
            </Button>
          </div>
        </div>
      ),
    },
  ];

  const householdGeneralRows = householdRows.filter((row) => row.id !== "household-invite-code");

  const calendarRows: SearchableRow[] = [
    {
      id: "calendar-week-start",
      section: "calendar",
      keywords: "每週起始日 週日 週一 行事曆 week start",
      node: (
        <div key="calendar-week-start" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>每週起始日</strong>
            <Text muted small>
              套用至所有家庭成員的月曆與週曆檢視。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="每週起始日"
              size="sm"
              options={WEEK_START_OPTIONS}
              value={draftCalendar.weekStart}
              onChange={(weekStart) => setDraftCalendar((prev) => ({ ...prev, weekStart }))}
            />
          </div>
        </div>
      ),
    },
    {
      id: "calendar-weekends",
      section: "calendar",
      keywords: "顯示週末 週六 週日 行事曆 weekends",
      node: (
        <div key="calendar-weekends" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>顯示週末</strong>
            <Text muted small>
              關閉後週曆將僅顯示週一至週五。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="sm"
              label="顯示週末"
              hideLabel
              checked={draftCalendar.showWeekends}
              onChange={(event) =>
                setDraftCalendar((prev) => ({ ...prev, showWeekends: event.target.checked }))
              }
            />
          </div>
        </div>
      ),
    },
    {
      id: "calendar-density",
      section: "calendar",
      keywords: "時間格密度 精簡 標準 高度 行事曆 density",
      node: (
        <div key="calendar-density" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>時間格密度</strong>
            <Text muted small>
              精簡模式可在同一個畫面顯示更多小時區段。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="時間格密度"
              size="sm"
              options={DENSITY_OPTIONS}
              value={draftCalendar.density}
              onChange={(density) => setDraftCalendar((prev) => ({ ...prev, density }))}
            />
          </div>
        </div>
      ),
    },
    {
      id: "calendar-hours",
      section: "calendar",
      keywords: "顯示時間區間 開始時間 結束時間 行事曆 hours",
      node: (
        <div key="calendar-hours" className={`${styles.row} ${styles.rowWideControl}`}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>顯示時間區間</strong>
            <Text muted small>
              控制日檢視與週檢視的起迄小時範圍。
            </Text>
          </div>
          <div className={styles.timeRangeGrid}>
            <Select
              label="開始時間"
              size="sm"
              value={String(draftCalendar.startHour)}
              options={START_HOUR_OPTIONS}
              onChange={updateStartHour}
            />
            <Select
              label="結束時間"
              size="sm"
              value={String(draftCalendar.endHour)}
              options={END_HOUR_OPTIONS}
              onChange={updateEndHour}
            />
          </div>
        </div>
      ),
    },
    {
      id: "calendar-channel",
      section: "calendar",
      keywords: "通知管道 推播 電子郵件 提醒 notification channel",
      node: (
        <div key="calendar-channel" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>通知管道</strong>
            <Text muted small>
              選擇行程提醒與變更通知的送達方式。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <Select
              label="通知管道"
              size="sm"
              value={draftCalendar.notificationChannel}
              options={CHANNEL_OPTIONS}
              onChange={(val) => {
                if (val) {
                  setDraftCalendar((prev) => ({
                    ...prev,
                    notificationChannel: val as SettingsCalendarPrefs["notificationChannel"],
                  }));
                }
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "calendar-advance",
      section: "calendar",
      keywords: "預設提前提醒 分鐘 行前通知 reminder advance",
      node: (
        <div key="calendar-advance" className={`${styles.row} ${styles.rowWideControl}`}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>預設提前提醒</strong>
            <Text muted small>
              {draftCalendar.advanceMinutes === 0
                ? "目前關閉新行程的預設提醒。"
                : `活動開始前 ${draftCalendar.advanceMinutes} 分鐘發送提醒。`}
            </Text>
          </div>
          <div className={styles.sliderRowControl}>
            <div className={styles.sliderWrap}>
              <Slider
                label="預設提前提醒（分鐘）"
                size="sm"
                min={0}
                max={60}
                step={5}
                value={draftCalendar.advanceMinutes}
                onChange={(advanceMinutes) =>
                  setDraftCalendar((prev) => ({ ...prev, advanceMinutes }))
                }
              />
            </div>
            <span className={styles.sliderReadout} aria-hidden="true">
              {draftCalendar.advanceMinutes === 0
                ? "關閉"
                : `${draftCalendar.advanceMinutes} 分鐘`}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: "calendar-instant-alert",
      section: "calendar",
      keywords: "行程異動通知 新增 修改 提醒 alert",
      node: (
        <div key="calendar-instant-alert" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>行程異動通知</strong>
            <Text muted small>
              其他成員新增或調整共享行程時立即通知。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="sm"
              label="行程異動通知"
              hideLabel
              checked={draftCalendar.instantChangeAlert}
              onChange={(event) =>
                setDraftCalendar((prev) => ({
                  ...prev,
                  instantChangeAlert: event.target.checked,
                }))
              }
            />
          </div>
        </div>
      ),
    },
    {
      id: "calendar-weekly-digest",
      section: "calendar",
      keywords: "每週摘要 週日 傍晚 行程彙整 digest",
      node: (
        <div key="calendar-weekly-digest" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>每週日傍晚寄送下週摘要</strong>
            <Text muted small>
              彙整未來七天家庭行程與待準備項目。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="sm"
              label="每週日傍晚寄送下週摘要"
              hideLabel
              checked={draftCalendar.weeklyDigest}
              onChange={(event) =>
                setDraftCalendar((prev) => ({ ...prev, weeklyDigest: event.target.checked }))
              }
            />
          </div>
        </div>
      ),
    },
  ];

  const currencyPrefix = CURRENCY_FORMATTER[draftAccounting.currency];
  const formattedBudget = `${currencyPrefix}${draftAccounting.monthlyBudget.toLocaleString("zh-TW")}`;
  const thresholdAmount = Math.round(
    (draftAccounting.monthlyBudget * draftAccounting.alertThreshold) / 100,
  );
  const formattedThresholdAmount = `${currencyPrefix}${thresholdAmount.toLocaleString("zh-TW")}`;

  const accountingRows: SearchableRow[] = [
    {
      id: "accounting-currency",
      section: "accounting",
      keywords: "主要幣別 貨幣 新台幣 美元 日圓 記帳 currency",
      node: (
        <div key="accounting-currency" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>主要幣別</strong>
            <Text muted small>
              套用至家庭收支總覽與月度預算報表。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <Select
              label="主要幣別"
              size="sm"
              value={draftAccounting.currency}
              options={CURRENCY_OPTIONS}
              onChange={(val) => {
                if (val) {
                  setDraftAccounting((prev) => ({
                    ...prev,
                    currency: val as SettingsAccountingPrefs["currency"],
                  }));
                }
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "accounting-settlement-day",
      section: "accounting",
      keywords: "每月結算日 記帳週期 結算日 settlement",
      node: (
        <div key="accounting-settlement-day" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>每月結算日</strong>
            <Text muted small>
              每月 {draftAccounting.settlementDay} 日重設預算週期並彙整收支。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <NumberField
              label="每月結算日"
              size="sm"
              min={1}
              max={28}
              step={1}
              value={draftAccounting.settlementDay}
              onChange={(val) => {
                if (Number.isFinite(val)) {
                  setDraftAccounting((prev) => ({
                    ...prev,
                    settlementDay: Math.max(1, Math.min(28, Math.round(val))),
                  }));
                }
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "accounting-budget",
      section: "accounting",
      keywords: "每月家庭預算 預算上限 支出 記帳 budget",
      node: (
        <div key="accounting-budget" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>每月家庭預算</strong>
            <Text muted small>
              <span className={styles.tabularNote}>目前目標為 {formattedBudget}。</span>
            </Text>
          </div>
          <div className={styles.rowControl}>
            <NumberField
              label="每月家庭預算"
              size="sm"
              min={0}
              max={500000}
              step={1000}
              value={draftAccounting.monthlyBudget}
              onChange={(val) => {
                if (Number.isFinite(val)) {
                  setDraftAccounting((prev) => ({
                    ...prev,
                    monthlyBudget: Math.max(0, Math.round(val)),
                  }));
                }
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "accounting-threshold",
      section: "accounting",
      keywords: "預算提醒門檻 超支 警告 百分比 threshold",
      node: (
        <div key="accounting-threshold" className={`${styles.row} ${styles.rowWideControl}`}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>預算提醒門檻</strong>
            <Text muted small>
              <span className={styles.tabularNote}>
                累計支出達 {formattedThresholdAmount}（{draftAccounting.alertThreshold}%）時通知。
              </span>
            </Text>
          </div>
          <div className={styles.sliderRowControl}>
            <div className={styles.sliderWrap}>
              <Slider
                label="預算提醒門檻（%）"
                size="sm"
                min={50}
                max={100}
                step={5}
                value={draftAccounting.alertThreshold}
                onChange={(alertThreshold) =>
                  setDraftAccounting((prev) => ({ ...prev, alertThreshold }))
                }
              />
            </div>
            <span className={styles.sliderReadout} aria-hidden="true">
              {draftAccounting.alertThreshold}%
            </span>
          </div>
        </div>
      ),
    },
    {
      id: "accounting-split",
      section: "accounting",
      keywords: "預設分攤方式 均分 依比例 紀錄者 記帳 split",
      node: (
        <div key="accounting-split" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>預設分攤方式</strong>
            <Text muted small>
              新增共同支出時預先套用的分攤規則。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              label="預設分攤方式"
              size="sm"
              options={SPLIT_OPTIONS}
              value={draftAccounting.splitMethod}
              onChange={(splitMethod) => setDraftAccounting((prev) => ({ ...prev, splitMethod }))}
            />
          </div>
        </div>
      ),
    },
    {
      id: "accounting-reminder",
      section: "accounting",
      keywords: "月底結算提醒 記帳 通知 settlement reminder",
      node: (
        <div key="accounting-reminder" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>結算日提醒</strong>
            <Text muted small>
              於結算日前一天提醒成員補齊當月帳目。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="sm"
              label="結算日提醒"
              hideLabel
              checked={draftAccounting.monthEndReminder}
              onChange={(event) =>
                setDraftAccounting((prev) => ({
                  ...prev,
                  monthEndReminder: event.target.checked,
                }))
              }
            />
          </div>
        </div>
      ),
    },
  ];

  const securityRows: SearchableRow[] = [
    {
      id: "security-two-factor",
      section: "security",
      keywords: "兩步驟驗證 2FA 安全 登入 驗證 security",
      node: (
        <div key="security-two-factor" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>兩步驟驗證</strong>
            <Text muted small>
              {twoFactor
                ? "在新裝置登入時會要求額外驗證碼。"
                : "目前僅使用電子郵件與密碼登入。"}
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="sm"
              label="兩步驟驗證"
              hideLabel
              checked={twoFactor}
              onChange={(event) => {
                const next = event.target.checked;
                setTwoFactor(next);
                notify(next ? "已啟用兩步驟驗證" : "已停用兩步驟驗證", next ? "success" : "info");
              }}
            />
          </div>
        </div>
      ),
    },
    {
      id: "security-export",
      section: "security",
      keywords: "匯出資料 備份 JSON 下載 export",
      node: (
        <div key="security-export" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>匯出設定備份</strong>
            <Text muted small>
              以 JSON 格式下載目前的空間偏好、成員與提醒設定。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Button size="sm" variant="outline" onClick={exportSettingsJson}>
              匯出 JSON
            </Button>
          </div>
        </div>
      ),
    },
  ];

  const allSearchableRows = [
    ...profileRows,
    ...appearanceRows,
    ...householdRows,
    ...calendarRows,
    ...accountingRows,
    ...securityRows,
  ];

  const groupedSearchResults = trimmedQuery
    ? ALL_SECTIONS.map((sec) => ({
        section: sec,
        rows: allSearchableRows.filter(
          (row) => row.section === sec.id && row.keywords.toLowerCase().includes(trimmedQuery),
        ),
      })).filter((group) => group.rows.length > 0)
    : [];

  const otherSessionsCount = sessions.filter((item) => !item.current).length;
  const StageEl = embedded ? "div" : "main";
  const SectionHeadingTag = embedded ? "h2" : "h1";
  const SubHeadingTag = embedded ? "h3" : "h2";

  return (
    <div
      className={styles.workspace}
      data-in-shell={inShell || undefined}
      data-embedded={embedded || undefined}
    >
      <StageEl className={styles.panel} aria-label="設定工作區">
        <aside className={styles.subNavRail} aria-label="設定分類">
          {controlledQuery === undefined && (
            <div className={styles.subNavSearch}>
              <SearchField label="搜尋設定" size="sm" value={query} onChange={updateQuery} />
            </div>
          )}

          <div
            ref={navRef}
            className={styles.subNavList}
            data-measured={indicator ? "true" : undefined}
            data-animated={animated ? "true" : undefined}
          >
            {indicator && !trimmedQuery && (
              <span
                className={styles.subNavIndicator}
                aria-hidden="true"
                style={
                  {
                    "--settings-nav-y": `${indicator.top}px`,
                    "--settings-nav-h": `${indicator.height}px`,
                  } as CSSProperties
                }
              />
            )}

            {NAV_GROUPS.map((group) => (
              <div key={group.id} className={styles.subNavGroup}>
                <span className={styles.subNavGroupLabel}>{group.label}</span>
                <div className={styles.subNavItems}>
                  {group.items.map((item) => {
                    const isCurrent = !trimmedQuery && activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={styles.subNavBtn}
                        data-section={item.id}
                        aria-current={isCurrent ? "page" : undefined}
                        data-no-press=""
                        onClick={() => {
                          if (trimmedQuery) updateQuery("");
                          selectSection(item.id);
                        }}
                      >
                        <span>{item.label}</span>
                        {item.id === "household" && (
                          <span className={styles.subNavCount}>{members.length}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <nav className={styles.mobileNav} aria-label="設定分類">
          <div className={styles.mobileNavRow}>
            {ALL_SECTIONS.map((item) => {
              const isCurrent = !trimmedQuery && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={styles.mobileNavBtn}
                  aria-current={isCurrent ? "page" : undefined}
                  data-no-press=""
                  onClick={() => {
                    if (trimmedQuery) updateQuery("");
                    selectSection(item.id);
                  }}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className={styles.contentCol}>
          <div ref={scrollRef} className={styles.scrollArea}>
            <div className={styles.contentInner}>
              {trimmedQuery ? (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>
                        搜尋「{query.trim()}」
                      </SectionHeadingTag>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => updateQuery("")}>
                      清除搜尋
                    </Button>
                  </div>

                  {groupedSearchResults.length === 0 ? (
                    <EmptyState
                      message="找不到符合的設定項目。"
                      action={
                        <Button variant="outline" size="sm" onClick={() => updateQuery("")}>
                          清除搜尋
                        </Button>
                      }
                    />
                  ) : (
                    groupedSearchResults.map((group) => (
                      <section key={group.section.id} className={styles.searchGroup}>
                        <div className={styles.searchGroupHeader}>
                          <SubHeadingTag className={styles.groupTitle}>
                            {group.section.label}
                          </SubHeadingTag>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              updateQuery("");
                              selectSection(group.section.id);
                            }}
                          >
                            前往分類
                          </Button>
                        </div>
                        <div className={styles.rowList}>
                          {group.rows.map((row) => row.node)}
                        </div>
                      </section>
                    ))
                  )}
                </>
              ) : activeSection === "profile" ? (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>個人資料</SectionHeadingTag>
                    </div>
                  </div>

                  <Card variant="elevated" padding={20}>
                    <div className={styles.cardContentRow}>
                      <div className={styles.cardIdentity}>
                        <Avatar name={draftProfile.name || "成"} src={draftProfile.src} size="lg" />
                        <div className={styles.cardMeta}>
                          <div className={styles.cardTitleRow}>
                            <strong className={styles.cardTitle}>
                              {draftProfile.name || "未命名成員"}
                            </strong>
                            <Badge size="sm" tone="info">
                              {draftProfile.role}
                            </Badge>
                          </div>
                          <Text muted small>
                            {draftProfile.email || "—"}
                          </Text>
                        </div>
                      </div>

                      <fieldset className={styles.avatarPicker} aria-label="選擇頭像樣式">
                        {AVATAR_PRESETS.map((preset) => {
                          const selected = (draftProfile.src ?? "") === (preset.src ?? "");
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              className={styles.avatarChoice}
                              aria-label={preset.label}
                              aria-pressed={selected}
                              onClick={() =>
                                setDraftProfile((prev) => ({ ...prev, src: preset.src }))
                              }
                            >
                              <Avatar
                                name={draftProfile.name || "成"}
                                src={preset.src}
                                size="sm"
                              />
                            </button>
                          );
                        })}
                      </fieldset>
                    </div>
                  </Card>

                  <div className={styles.rowList}>{profileRows.map((row) => row.node)}</div>
                </>
              ) : activeSection === "appearance" ? (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>
                        外觀與介面
                      </SectionHeadingTag>
                    </div>
                  </div>
                  <div className={styles.rowList}>{appearanceRows.map((row) => row.node)}</div>
                </>
              ) : activeSection === "household" ? (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>
                        空間與成員
                      </SectionHeadingTag>
                    </div>
                    <Button size="sm" icon="add" onClick={() => setInviteOpen(true)}>
                      邀請成員
                    </Button>
                  </div>

                  <Card variant="elevated" padding={20}>
                    <div className={styles.inviteCardBody}>
                      <div className={styles.cardMeta}>
                        <div className={styles.cardTitleRow}>
                          <strong className={styles.cardTitle}>{draftHousehold.name || "共享空間"}</strong>
                          <Badge size="sm" tone="info">
                            {members.length} 位成員
                          </Badge>
                        </div>
                        <Text muted small>
                          將邀請碼分享給家人，即可加入同一個行事曆與記帳空間。
                        </Text>
                      </div>
                      <div className={styles.inviteCodeGroup}>
                        <code className={styles.inviteCode}>{draftHousehold.inviteCode}</code>
                        <Button
                          size="sm"
                          variant="outline"
                          icon="content-copy"
                          onClick={copyInviteCode}
                        >
                          複製邀請碼
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRegenOpen(true)}>
                          重新產生
                        </Button>
                      </div>
                    </div>
                  </Card>

                  <div className={styles.rowList}>
                    {householdGeneralRows.map((row) => row.node)}
                  </div>

                  <section className={styles.groupBlock} aria-labelledby={`${uid}-members-heading`}>
                    <div className={styles.groupHeader}>
                      <div className={styles.groupTitleWrap}>
                        <SubHeadingTag id={`${uid}-members-heading`} className={styles.groupTitle}>
                          家庭成員
                        </SubHeadingTag>
                        <span className={styles.groupMeta}>{members.length} 位</span>
                      </div>
                    </div>

                    <ul className={styles.entityList}>
                      {members.map((member) => {
                        const isSelf = member.id === savedProfile.id;
                        return (
                          <li key={member.id} className={styles.entityRow}>
                            <div className={styles.entityMain}>
                              <Avatar name={member.name} src={member.src} size="sm" />
                              <div className={styles.entityCopy}>
                                <div className={styles.entityTitleRow}>
                                  <span className={styles.entityTitle}>{member.name}</span>
                                  {isSelf && (
                                    <Badge size="sm" tone="info">
                                      目前帳號
                                    </Badge>
                                  )}
                                </div>
                                <Text muted small>
                                  {member.email}
                                  {member.note ? `，${member.note}` : ""}
                                </Text>
                              </div>
                            </div>

                            <div className={styles.entityActions}>
                              <DropdownMenu
                                size="sm"
                                label={member.role}
                                ariaLabel={`變更 ${member.name} 的角色`}
                                items={ROLE_OPTIONS}
                                onAction={(role) => handleRoleChange(member, role)}
                              />
                              {!isSelf && (
                                <IconButton
                                  size="sm"
                                  icon="delete-outline"
                                  label={`移除 ${member.name}`}
                                  onClick={() => setRemovingMember(member)}
                                />
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                </>
              ) : activeSection === "calendar" ? (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>
                        行事曆與提醒
                      </SectionHeadingTag>
                    </div>
                  </div>
                  <div className={styles.rowList}>{calendarRows.map((row) => row.node)}</div>
                </>
              ) : activeSection === "accounting" ? (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>
                        記帳偏好
                      </SectionHeadingTag>
                    </div>
                  </div>
                  <div className={styles.rowList}>{accountingRows.map((row) => row.node)}</div>
                </>
              ) : (
                <>
                  <div className={styles.sectionHeader}>
                    <div className={styles.sectionHeading}>
                      <SectionHeadingTag className={styles.sectionTitle}>
                        帳號與安全
                      </SectionHeadingTag>
                    </div>
                  </div>

                  <Disclosure title="變更登入密碼">
                    <Form label="變更登入密碼" onSubmit={handlePasswordSubmit}>
                      <div className={styles.passwordForm}>
                        <TextField
                          id={`${uid}-current-pw`}
                          label="目前密碼"
                          type="password"
                          size="sm"
                          revealable
                          autoComplete="current-password"
                          value={currentPassword}
                          error={passwordErrors.current}
                          onChange={(event) => {
                            setCurrentPassword(event.target.value);
                            if (passwordErrors.current) {
                              setPasswordErrors((prev) => ({ ...prev, current: undefined }));
                            }
                          }}
                        />
                        <TextField
                          id={`${uid}-new-pw`}
                          label="新密碼"
                          type="password"
                          size="sm"
                          revealable
                          placeholder="至少 8 個字元"
                          autoComplete="new-password"
                          value={newPassword}
                          error={passwordErrors.next}
                          onChange={(event) => {
                            setNewPassword(event.target.value);
                            if (passwordErrors.next) {
                              setPasswordErrors((prev) => ({ ...prev, next: undefined }));
                            }
                          }}
                        />
                        <TextField
                          id={`${uid}-confirm-pw`}
                          label="確認新密碼"
                          type="password"
                          size="sm"
                          revealable
                          autoComplete="new-password"
                          value={confirmPassword}
                          error={passwordErrors.confirm}
                          onChange={(event) => {
                            setConfirmPassword(event.target.value);
                            if (passwordErrors.confirm) {
                              setPasswordErrors((prev) => ({ ...prev, confirm: undefined }));
                            }
                          }}
                        />
                        <div className={styles.passwordActions}>
                          <Button type="submit" size="sm">
                            更新密碼
                          </Button>
                        </div>
                      </div>
                    </Form>
                  </Disclosure>

                  <div className={styles.rowList}>{securityRows.map((row) => row.node)}</div>

                  <section className={styles.groupBlock} aria-labelledby={`${uid}-devices-heading`}>
                    <div className={styles.groupHeader}>
                      <div className={styles.groupTitleWrap}>
                        <SubHeadingTag id={`${uid}-devices-heading`} className={styles.groupTitle}>
                          已登入裝置
                        </SubHeadingTag>
                        <span className={styles.groupMeta}>{sessions.length} 台</span>
                      </div>
                      {otherSessionsCount > 0 && (
                        <Button size="sm" variant="outline" onClick={signOutOtherSessions}>
                          登出其他裝置
                        </Button>
                      )}
                    </div>

                    <ul className={styles.entityList}>
                      {sessions.map((session) => (
                        <li key={session.id} className={styles.entityRow}>
                          <div className={styles.entityCopy}>
                            <div className={styles.entityTitleRow}>
                              <span className={styles.entityTitle}>{session.device}</span>
                              {session.current && (
                                <Badge size="sm" tone="success">
                                  目前裝置
                                </Badge>
                              )}
                            </div>
                            <Text muted small>
                              <span className={styles.tabularNote}>
                                {session.location}，{session.lastActive}
                              </span>
                            </Text>
                          </div>

                          {!session.current && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => signOutSession(session)}
                            >
                              登出
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className={styles.dangerCard} aria-labelledby={`${uid}-danger-heading`}>
                    <div className={styles.dangerCopy}>
                      <SubHeadingTag id={`${uid}-danger-heading`} className={styles.dangerTitle}>
                        退出「{savedHousehold.name}」
                      </SubHeadingTag>
                      <Text muted small>
                        退出後將無法存取共享行事曆與記帳紀錄，重新加入需再次輸入邀請碼。
                      </Text>
                    </div>
                    <div className={styles.dangerAction}>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setLeaveConfirmText("");
                          setLeaveOpen(true);
                        }}
                      >
                        退出空間
                      </Button>
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>

          {anyDirty && (
            <section className={styles.saveBar} aria-label="未儲存變更操作列">
              <div className={styles.saveBarInner}>
                <div className={styles.saveBarStatus}>
                  <Badge size="sm" tone="warning">
                    尚未儲存
                  </Badge>
                  <Text muted small>
                    設定已修改，儲存後套用至空間。
                  </Text>
                </div>
                <div className={styles.saveBarActions}>
                  <Button size="sm" variant="ghost" onClick={discardAllChanges}>
                    捨棄變更
                  </Button>
                  <Button size="sm" onClick={saveAllChanges}>
                    儲存變更
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>
      </StageEl>

      <Dialog
        title="重新產生家庭邀請碼"
        open={regenOpen}
        onClose={() => setRegenOpen(false)}
      >
        <div className={styles.dialogBody}>
          <Text muted small>
            產生新代碼後，目前的邀請碼「{draftHousehold.inviteCode}」會立即失效，已加入的成員不受影響。
          </Text>
          <div className={styles.dialogActions}>
            <Button size="sm" variant="ghost" onClick={() => setRegenOpen(false)}>
              取消
            </Button>
            <Button size="sm" onClick={confirmRegenerateCode}>
              確認產生
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        title="邀請家庭成員"
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setInviteErrors({});
        }}
      >
        <Form label="邀請家庭成員" onSubmit={handleInviteSubmit}>
          <div className={styles.dialogBody}>
            <TextField
              id={`${uid}-invite-name`}
              label="成員名稱"
              size="sm"
              placeholder="例如：林媽媽"
              value={inviteName}
              error={inviteErrors.name}
              onChange={(event) => {
                setInviteName(event.target.value);
                if (inviteErrors.name) setInviteErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
            <TextField
              id={`${uid}-invite-email`}
              label="電子郵件"
              type="email"
              size="sm"
              placeholder="member@example.com"
              value={inviteEmail}
              error={inviteErrors.email}
              onChange={(event) => {
                setInviteEmail(event.target.value);
                if (inviteErrors.email) setInviteErrors((prev) => ({ ...prev, email: undefined }));
              }}
            />
            <Select
              label="成員角色"
              size="sm"
              value={inviteRole}
              options={ROLE_OPTIONS}
              onChange={(val) => {
                if (val) setInviteRole(val);
              }}
            />
            <div className={styles.dialogActions}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setInviteOpen(false);
                  setInviteErrors({});
                }}
              >
                取消
              </Button>
              <Button type="submit" size="sm">
                寄送邀請
              </Button>
            </div>
          </div>
        </Form>
      </Dialog>

      <Dialog
        title="移除家庭成員"
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
      >
        <div className={styles.dialogBody}>
          <Text muted small>
            確定要將「{removingMember?.name}」移出「{savedHousehold.name}」嗎？對方將失去共享行程與記帳權限。
          </Text>
          <div className={styles.dialogActions}>
            <Button size="sm" variant="ghost" onClick={() => setRemovingMember(null)}>
              取消
            </Button>
            <Button size="sm" variant="danger" onClick={confirmRemoveMember}>
              確認移除
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        title="確認退出共享空間"
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
      >
        <div className={styles.dialogBody}>
          <Text muted small>
            請輸入空間名稱「{savedHousehold.name}」以確認退出操作。
          </Text>
          <TextField
            id={`${uid}-leave-confirm`}
            label="確認空間名稱"
            size="sm"
            placeholder={savedHousehold.name}
            value={leaveConfirmText}
            onChange={(event) => setLeaveConfirmText(event.target.value)}
          />
          <div className={styles.dialogActions}>
            <Button size="sm" variant="ghost" onClick={() => setLeaveOpen(false)}>
              取消
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={leaveConfirmText.trim() !== savedHousehold.name}
              onClick={() => {
                setLeaveOpen(false);
                notify(`已送出退出「${savedHousehold.name}」的申請`, "warning");
              }}
            >
              確認退出
            </Button>
          </div>
        </div>
      </Dialog>

      {toast}
    </div>
  );
}
