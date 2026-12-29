"use client";

import { emailError, evaluatePassword, genders, passwordError } from "@/account-fields";
import { ConfirmDialog, FormActions } from "../patterns/actions";

import { usePanelWidth } from "../components/resize";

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
import {
  Avatar,
  Badge,
  Button,
  GoogleMark,
  Icon,
  IconButton,
  type IconName,
  Text,
} from "../primitives/base";
import { Dialog, Drawer, EmptyState, Popover, useToast } from "../components/feedback";
import { Form, SegmentedControl, Switch, TextArea, TextField } from "../primitives/fields";
import { PasswordStrength } from "../primitives/password-strength";
import { NumberField, Slider } from "../components/inputs";
import {
  type InsetShellLanguage,
  type InsetShellScale,
  type InsetSidebarMode,
  useInsetSidebar,
} from "../patterns/inset-shell";
import { Pagination, Tabs } from "../components/navigation";
import { Select } from "../components/pickers";
import { SearchField } from "../primitives/search";
import { type Theme, ThemeSwitch } from "../primitives/theme";
import styles from "./settings-workspace.module.css";

export type SettingsSectionId =
  "profile" | "appearance" | "security" | "household" | "calendar" | "accounting";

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
  today?: string;
  time?: string;
  tab?: string;
  settingsWidth?: number;
  onSettingsWidthChange?: (width: number) => void;
  initialSection?: SettingsSectionId;
  section?: SettingsSectionId;
  onSectionChange?: (section: SettingsSectionId, tab?: string) => void;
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
  accountActions?: {
    preferences: object;
    details?: {username:string;age:number;gender:string};
    applications: {id:string;email:string}[];
    review:(id:string,approve:boolean)=>Promise<boolean>;
    googleLinked:boolean;
    googleFailed:boolean;
    linkGoogle:()=>Promise<void>;
    save: (changes: {
      profile?: SettingsProfile;
      details?: { age: number; gender: (typeof genders)[number] };
      calendar?: SettingsCalendarPrefs;
      accounting?: SettingsAccountingPrefs;
      home?: SettingsHousehold;
    }) => Promise<boolean>;
    add: (name: string, email: string, password: string) => Promise<boolean>;
    remove: (id: string) => Promise<boolean>;
    password: (current: string, password: string) => Promise<boolean>;
    revoke: (id: string) => Promise<boolean>;
    timeFormat: (value: "12h" | "24h") => Promise<boolean>;
  };
  onMembersChange?: (
    update: (members: readonly SettingsMember[]) => readonly SettingsMember[],
  ) => void;
  onProfileSave?: (profile: SettingsProfile) => void;
  onHouseholdSave?: (household: SettingsHousehold) => void;
  onCalendarSave?: (prefs: SettingsCalendarPrefs) => void;
  onAccountingSave?: (prefs: SettingsAccountingPrefs) => void;
  embedded?: boolean;
};

type NavGroup = {
  id: string;
  label: string;
  items: readonly { id: SettingsSectionId; label: string; icon: IconName }[];
};

const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "personal",
    label: "我的帳號",
    items: [
      { id: "profile", label: "個人資料", icon: "person-outline" },
      { id: "security", label: "帳號與安全", icon: "lock-outline" },
    ],
  },
  {
    id: "preferences",
    label: "使用偏好",
    items: [
      { id: "appearance", label: "外觀與介面", icon: "format-paint-outline" },
      { id: "calendar", label: "行事曆", icon: "calendar-month-outline" },
      { id: "accounting", label: "記帳偏好", icon: "account-balance-wallet-outline" },
      { id: "household", label: "空間與成員", icon: "group-outline" },
    ],
  },
];

const menuEnglish: Record<string, string> = {
  personal: "My account",
  preferences: "Preferences",
  profile: "Profile",
  appearance: "Appearance",
  accounting: "Ledger",
  calendar: "Calendar",
  security: "Account & security",
  household: "Space & members",
};
const ALL_SECTIONS = NAV_GROUPS.flatMap((group) => group.items);
const SESSIONS_PER_PAGE = 6;
const regionalIds = new Set(["appearance-language", "appearance-time-format"]);

function deviceIcon(device: string): IconName {
  if (/iPad|tablet/i.test(device)) return "tablet-android";
  if (/iPhone|Android/i.test(device)) return "phone-android";
  if (/Windows|Macintosh|Linux/i.test(device)) return "computer-outline";
  return "devices";
}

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


const CURRENCY_FORMATTER: Record<SettingsAccountingPrefs["currency"], string> = {
  TWD: "NT$",
  USD: "US$",
  JPY: "¥",
  HKD: "HK$",
};

type SearchableRow = {
  id: string;
  section: SettingsSectionId;
  keywords: string;
  node: ReactNode;
};

function WeekPreview({ today, prefs, language, timeFormat }: {
  today: string;
  prefs: SettingsCalendarPrefs;
  language: InsetShellLanguage;
  timeFormat: "12h" | "24h";
}) {
  const anchor = new Date(today);
  const offset = (anchor.getUTCDay() + (prefs.weekStart === "mon" ? 6 : 0)) % 7;
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(anchor);
    date.setUTCDate(date.getUTCDate() - offset + index);
    return date;
  }).filter((date) => prefs.showWeekends || ![0, 6].includes(date.getUTCDay()));
  const locale = language === "en" ? "en-US" : "zh-TW";
  const range = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const hour = (h: number) => timeFormat === "24h"
    ? `${String(h).padStart(2, "0")}:00`
    : `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
  return (
    <section className={styles.weekPreview} aria-label="週曆預覽">
      <div className={styles.previewHeading}>
        <strong>{range.format(days[0])} – {range.format(days[days.length - 1])}</strong>
        <span className={styles.hours}><Icon name="schedule" size="sm" />{hour(prefs.startHour)} – {hour(prefs.endHour)}</span>
      </div>
      <div className={styles.week} data-compact={prefs.density === "compact"}>
        {days.map((date) => (
          <div key={date.getUTCDay()}>
            {weekday.format(date)}
            <time dateTime={date.toISOString().slice(0, 10)}
              aria-current={date.getTime() === anchor.getTime() ? "date" : undefined}>
              {date.getUTCDate()}
            </time>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SettingsWorkspace({
  today,
  time,
  tab: controlledTab,
  settingsWidth,
  onSettingsWidthChange,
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
  accountActions,
  onMembersChange,
  onProfileSave,
  onHouseholdSave,
  onCalendarSave,
  onAccountingSave,
  embedded = false,
}: SettingsWorkspaceProps) {
  const rail = usePanelWidth("設定分類寬度",204,176,320,settingsWidth,onSettingsWidthChange);
  const uid = useId();
  const insetSidebar = useInsetSidebar();
  const inShell = Boolean(insetSidebar);
  const dialogLayout = insetSidebar?.isDesktop === false ? "stack" : "inline";
  const { notify, toast } = useToast();

  // Active section
  const [uncontrolledSection, setUncontrolledSection] = useState<SettingsSectionId>(initialSection);
  const activeSection = controlledSection ?? uncontrolledSection;

  const [localTab, setLocalTab] = useState("");
  const tab = controlledTab ?? localTab;

  function selectSection(next: SettingsSectionId, nextTab = "") {
    if (controlledTab === undefined) setLocalTab(nextTab);
    if (controlledSection === undefined) {
      setUncontrolledSection(next);
    }
    onSectionChange?.(next, nextTab);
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
    if (!accountActions) notify(`顯示大小已切換為${SCALE_LABELS[next]}`);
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

  const [uncontrolledLanguage, setUncontrolledLanguage] = useState<InsetShellLanguage>("zh-Hant");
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
    if (onSidebarModeChange) onSidebarModeChange(next);
    else insetSidebar?.setMode(next);
  }

  const [localTimeFormat, setTimeFormat] = useState<"24h" | "12h">(initialTimeFormat);
  const timeFormat = accountActions ? initialTimeFormat : localTimeFormat;

  // Saved snapshots & editable drafts
  const [savedProfile, setSavedProfile] = useState<SettingsProfile>(initialProfile);
  const [draftProfile, setDraftProfile] = useState<SettingsProfile>(initialProfile);
  const [profileErrors, setProfileErrors] = useState<{ name?: string; email?: string }>({});

  const initialDetails = accountActions?.details;
  const [savedDetails, setSavedDetails] = useState(initialDetails);
  const [draftDetails, setDraftDetails] = useState(initialDetails);

  const [savedHousehold, setSavedHousehold] = useState<SettingsHousehold>(initialHousehold);
  const [draftHousehold, setDraftHousehold] = useState<SettingsHousehold>(initialHousehold);
  const [householdError, setHouseholdError] = useState<string>();

  const [localMembers, setLocalMembers] = useState(initialMembers);
  const members = accountActions || onMembersChange ? initialMembers : localMembers;
  const setMembers = onMembersChange ?? setLocalMembers;
  const isAdmin = initialProfile.role === "管理員";

  const [savedCalendar, setSavedCalendar] = useState<SettingsCalendarPrefs>(initialCalendarPrefs);
  const [draftCalendar, setDraftCalendar] = useState<SettingsCalendarPrefs>(initialCalendarPrefs);

  const [savedAccounting, setSavedAccounting] =
    useState<SettingsAccountingPrefs>(initialAccountingPrefs);
  const [draftAccounting, setDraftAccounting] =
    useState<SettingsAccountingPrefs>(initialAccountingPrefs);

  // Security states
  const [twoFactor, setTwoFactor] = useState(initialTwoFactor);
  const [localSessions, setSessions] = useState<readonly SettingsDeviceSession[]>(initialSessions);
  const sessions = accountActions ? initialSessions : localSessions;
  const [sessionPage, setSessionPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(sessions.length / SESSIONS_PER_PAGE));
  const currentPage = Math.min(sessionPage, pageCount);
  const firstSession = (currentPage - 1) * SESSIONS_PER_PAGE;
  const [initialPassword, setInitialPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  // Dialog states
  const [navOpen, setNavOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordPending, setPasswordPending] = useState(false);
  const [passwordFailed, setPasswordFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addMemberName, setAddMemberName] = useState("");
  const [addMemberEmail, setAddMemberEmail] = useState("");
  const [addMemberFailed, setAddMemberFailed] = useState(false);
  const [addMemberErrors, setAddMemberErrors] = useState<{ name?: string; email?: string }>({});
  const [removingMember, setRemovingMember] = useState<SettingsMember | null>(null);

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

  // Adopt changes from another tab without discarding an open draft.
  useEffect(() => {
    if (
      accountActions &&
      draftCalendar === savedCalendar &&
      initialCalendarPrefs !== savedCalendar
    ) {
      setSavedCalendar(initialCalendarPrefs);
      setDraftCalendar(initialCalendarPrefs);
    }
  }, [accountActions, initialCalendarPrefs, draftCalendar, savedCalendar]);
  useEffect(() => {
    if (
      accountActions &&
      draftAccounting === savedAccounting &&
      initialAccountingPrefs !== savedAccounting
    ) {
      setSavedAccounting(initialAccountingPrefs);
      setDraftAccounting(initialAccountingPrefs);
    }
  }, [accountActions, initialAccountingPrefs, draftAccounting, savedAccounting]);

  // Dirty checks
  const profileDirty =
    draftProfile.name !== savedProfile.name ||
    draftProfile.email !== savedProfile.email ||
    draftProfile.phone !== savedProfile.phone ||
    draftProfile.note !== savedProfile.note ||
    (draftProfile.src ?? "") !== (savedProfile.src ?? "");

  const detailsDirty =
    Boolean(draftDetails && savedDetails) &&
    (draftDetails?.age !== savedDetails?.age || draftDetails?.gender !== savedDetails?.gender);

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
    draftAccounting.monthEndReminder !== savedAccounting.monthEndReminder;

  const anyDirty =
    profileDirty || detailsDirty || householdDirty || calendarDirty || accountingDirty;

  async function saveAllChanges() {
    let hasError = false;
    const nextProfileErrors: { name?: string; email?: string } = {};

    if (!draftProfile.name.trim()) {
      nextProfileErrors.name = "請輸入顯示名稱。";
      hasError = true;
    }
    const emailIssue = emailError(draftProfile.email);
    if (emailIssue) {
      nextProfileErrors.email = emailIssue;
      hasError = true;
    }
    setProfileErrors(nextProfileErrors);

    if (householdDirty && !draftHousehold.name.trim()) {
      setHouseholdError("請輸入空間名稱。");
      hasError = true;
    } else {
      setHouseholdError(undefined);
    }

    if (hasError) {
      if (trimmedQuery) updateQuery("");
      selectSection(nextProfileErrors.name || nextProfileErrors.email ? "profile" : "household");
      // Changing sections may mount the field in a new tab.
      requestAnimationFrame(() => {
        scrollRef.current?.querySelector<HTMLElement>('input[aria-invalid="true"]')?.focus();
      });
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

    if (saving) return;
    if (accountActions) {
      setSaving(true);
      try {
        if (
          !(await accountActions.save({
            profile: profileDirty ? cleanProfile : undefined,
            details:
              detailsDirty && draftDetails
                ? {
                    age: draftDetails.age,
                    gender: draftDetails.gender as (typeof genders)[number],
                  }
                : undefined,
            home: householdDirty ? cleanHousehold : undefined,
            calendar: calendarDirty ? draftCalendar : undefined,
            accounting: accountingDirty ? draftAccounting : undefined,
          }))
        )
          return;
      } finally {
        setSaving(false);
      }
    }

    if (detailsDirty && draftDetails) {
      setSavedDetails(draftDetails);
    }

    if (profileDirty) {
      setSavedProfile(cleanProfile);
      setDraftProfile((current) => (current === draftProfile ? cleanProfile : current));
      if (!accountActions)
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
      setDraftHousehold((current) => (current === draftHousehold ? cleanHousehold : current));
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
    setDraftDetails(savedDetails);
    setDraftHousehold(savedHousehold);
    setDraftCalendar(savedCalendar);
    setDraftAccounting(savedAccounting);
    setProfileErrors({});
    setHouseholdError(undefined);
    notify("已捨棄未儲存的變更");
  }

  // Member actions
  function closeAddMember() {
    setInitialPassword("");
    setAddMemberOpen(false);
    setAddMemberFailed(false);
    setAddMemberErrors({});
  }

  async function handleAddMemberSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin || addingMember || (accountActions && !evaluatePassword(initialPassword).valid))
      return;
    setAddMemberFailed(false);
    const trimmedName = addMemberName.trim();
    const trimmedEmail = addMemberEmail.trim();
    const nextErrors: { name?: string; email?: string } = {};

    if (!trimmedName) {
      nextErrors.name = "請輸入成員名稱。";
    }
    const emailIssue = emailError(trimmedEmail);
    if (emailIssue) {
      nextErrors.email = emailIssue;
    } else if (members.some((m) => m.email.toLowerCase() === trimmedEmail.toLowerCase())) {
      nextErrors.email = "此電子郵件已在成員名單中。";
    }

    setAddMemberErrors(nextErrors);
    if (nextErrors.name || nextErrors.email) return;

    const created: SettingsMember = {
      id: `member-${Date.now()}`,
      name: trimmedName,
      email: trimmedEmail,
      role: "成員",
    };
    if (accountActions) {
      setAddingMember(true);
      try {
        if (!(await accountActions.add(trimmedName, trimmedEmail, initialPassword))) {
          setAddMemberFailed(true);
          return;
        }
      } finally {
        setAddingMember(false);
      }
    } else setMembers((prev) => [...prev, created]);
    setAddMemberName("");
    setAddMemberEmail("");
    closeAddMember();
    notify(`已新增成員 ${trimmedName}`, "success");
  }

  async function confirmRemoveMember() {
    if (!isAdmin || !removingMember || removingMember.id === savedProfile.id) return;
    const removed = removingMember;
    if (accountActions) {
      if (await accountActions.remove(removed.id)) {
        setRemovingMember(null);
        notify(`已停用 ${removed.name} 的帳號`, "success");
      }
      return;
    }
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
  function closePassword() {
    setPasswordOpen(false);
    setPasswordFailed(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordErrors({});
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordPending) return;
    setPasswordFailed(false);
    const nextErrors: { current?: string; next?: string; confirm?: string } = {};
    if (!currentPassword) {
      nextErrors.current = "請輸入目前密碼。";
    }
    const nextPwError = passwordError(newPassword);
    if (nextPwError) {
      nextErrors.next = nextPwError;
    } else if (newPassword === currentPassword) {
      nextErrors.next = "新密碼不可與目前密碼相同。";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirm = "兩次輸入的新密碼不一致。";
    }
    setPasswordErrors(nextErrors);
    if (nextErrors.current || nextErrors.next || nextErrors.confirm) return;

    setPasswordPending(true);
    try {
      if (accountActions && !(await accountActions.password(currentPassword, newPassword))) {
        setPasswordFailed(true);
        return;
      }
      closePassword();
      notify("已更新登入密碼", "success");
    } finally {
      setPasswordPending(false);
    }
  }

  // Session & export actions
  async function signOutSession(session: SettingsDeviceSession) {
    if (accountActions && !(await accountActions.revoke(session.id))) return;
    setSessions((prev) => prev.filter((item) => item.id !== session.id));
    notify(`已登出 ${session.device}`, "success");
  }

  async function signOutOtherSessions() {
    if (accountActions && !(await accountActions.revoke("others"))) return;
    const others = sessions.filter((item) => !item.current);
    if (others.length === 0) return;
    setSessions((prev) => prev.filter((item) => item.current));
    setSessionPage(1);
    notify("已登出其他裝置", "success");
  }

  function exportSettingsJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      preferences: accountActions?.preferences,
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
    notify("已匯出設定備份", "success");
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
  const accountIdentityRows: SearchableRow[] = [
    ...(draftDetails
      ? [
          {
            id: "profile-username",
            section: "profile" as const,
            keywords: "用戶名 帳號 名稱 登入 username handle",
            node: (
              <div key="profile-username" className={styles.row}>
                <div className={styles.rowInfo}>
                  <strong className={styles.rowLabel}>用戶名</strong>
                  <Text muted small>
                    用於登入 Hearth，建立後無法變更。
                  </Text>
                </div>
                <div className={styles.rowControl}>
                  <span className={styles.readOnlyValue}>{draftDetails.username}</span>
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      id: "profile-email",
      section: "profile",
      keywords: "電子郵件 信箱 email 聯絡",
      node: (
        <div key="profile-email" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>電子郵件</strong>
            <Text muted small>
              用於登入 Hearth。
            </Text>
          </div>
          <div className={styles.rowControl}>
            {accountActions ? (
              <span className={styles.readOnlyValue}>{draftProfile.email}</span>
            ) : (
              <TextField
                id={`${uid}-profile-email`}
                label="電子郵件"
                maxLength={254}
                type="email"
                size="md"
                value={draftProfile.email}
                error={profileErrors.email}
                onChange={(event) => {
                  setDraftProfile((prev) => ({ ...prev, email: event.target.value }));
                  if (profileErrors.email)
                    setProfileErrors((prev) => ({ ...prev, email: undefined }));
                }}
              />
            )}
          </div>
        </div>
      ),
    },
  ];

  const profileDetailRows: SearchableRow[] = [
    {
      id: "profile-name",
      section: "profile",
      keywords: "顯示名稱 姓名 個人資料 profile name",
      node: (
        <div key="profile-name" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>顯示名稱</strong>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-profile-name`}
              label="顯示名稱"
              maxLength={100}
              size="md"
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
    ...(draftDetails
      ? [
          {
            id: "profile-age",
            section: "profile" as const,
            keywords: "年齡 歲 age",
            node: (
              <div key="profile-age" className={styles.row}>
                <div className={styles.rowInfo}>
                  <strong className={styles.rowLabel}>年齡</strong>
                  <Text muted small>
                    只有你可以查看。
                  </Text>
                </div>
                <div className={styles.rowEnd}>
                  <NumberField
                    hideLabel
                    fullWidth
                    label="年齡"
                    size="md"
                    min={1}
                    max={120}
                    step={1}
                    value={draftDetails.age}
                    onChange={(val) => {
                      if (Number.isFinite(val)) {
                        setDraftDetails((prev) =>
                          prev ? { ...prev, age: Math.max(1, Math.min(120, Math.round(val))) } : prev,
                        );
                      }
                    }}
                  />
                </div>
              </div>
            ),
          },
          {
            id: "profile-gender",
            section: "profile" as const,
            keywords: "性別 gender",
            node: (
              <div key="profile-gender" className={styles.row}>
                <div className={styles.rowInfo}>
                  <strong className={styles.rowLabel}>性別</strong>
                  <Text muted small>
                    只有你可以查看。
                  </Text>
                </div>
                <div className={styles.rowControl}>
                  <Select
                    label="性別"
                    size="md"
                    value={draftDetails.gender}
                    options={genders.map((value) => ({ label: value, value }))}
                    onChange={(val) => {
                      if (val) {
                        setDraftDetails((prev) => (prev ? { ...prev, gender: val } : prev));
                      }
                    }}
                  />
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      id: "profile-phone",
      section: "profile",
      keywords: "聯絡電話 手機 電話 phone",
      node: (
        <div key="profile-phone" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>聯絡電話</strong>
            <Text muted small>
              只有你可以查看。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-profile-phone`}
              label="聯絡電話"
              maxLength={50}
              type="tel"
              size="md"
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
        <div key="profile-note" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>個人備註</strong>
            <Text muted small>
              只有你能看到這段備註。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextArea
              id={`${uid}-profile-note`}
              label="個人備註"
              maxLength={2000}
              size="md"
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

  const profileRows: SearchableRow[] = accountActions
    ? [...accountIdentityRows, ...profileDetailRows]
    : [profileDetailRows[0], accountIdentityRows[accountIdentityRows.length - 1], ...profileDetailRows.slice(1)];

  const appearanceRows: SearchableRow[] = [
    {
      id: "appearance-theme",
      section: "appearance",
      keywords: "外觀 主題 深色 淺色 跟隨系統 theme dark light",
      node: (
        <div key="appearance-theme" className={styles.themeRow}>
          <ThemeSwitch
            preview
            label="外觀主題"
            value={theme}
            onChange={handleThemeChange}
            sync={!inShell && !embedded}
          />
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
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              fullWidth
              label="顯示大小"
              size="md"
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
      keywords: "語言 導覽與日期語言 繁體中文 english language",
      node: (
        <div key="appearance-language" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>導覽與日期語言</strong>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              fullWidth
              label="導覽與日期語言"
              size="md"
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
            <strong className={styles.rowLabel}>桌面側邊欄</strong>
            <span className={styles.shortcutHint}>
              <Text muted small>按 Ctrl + B 切換。</Text>
            </span>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              fullWidth
              label="側邊欄顯示模式"
              size="md"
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
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              fullWidth
              label="時間格式"
              size="md"
              options={TIME_FORMAT_OPTIONS}
              value={timeFormat}
              onChange={async (next) => {
                if (accountActions) {
                  await accountActions.timeFormat(next);
                  return;
                }
                setTimeFormat(next);
                notify(`已切換為${next === "24h" ? " 24 小時制" : " 12 小時制"}`);
              }}
            />
          </div>
        </div>
      ),
    },
  ];

  const regionalRows = appearanceRows.filter((row) => regionalIds.has(row.id));
  const layoutRows = appearanceRows.filter((row) => !regionalIds.has(row.id));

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
              只有你能看到這個名稱。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <TextField
              id={`${uid}-space-name`}
              label="空間名稱"
              maxLength={100}
              size="md"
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
              用於顯示當地時間。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <Select
              label="空間時區"
              size="md"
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
  ];

  const calendarOptions: SearchableRow[] = [
    {
      id: "calendar-week-start",
      section: "calendar",
      keywords: "每週起始日 週日 週一 行事曆 week start",
      node: (
        <div key="calendar-week-start" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>每週起始日</strong>
            <Text muted small>
              套用到你的月曆和週曆。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              fullWidth
              label="每週起始日"
              size="md"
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
              關閉後，週曆只顯示週一至週五。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="md"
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
              精簡模式可同時顯示更多時段。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <SegmentedControl
              fullWidth
              label="時間格密度"
              size="md"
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
        <div key="calendar-hours" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>顯示時間區間</strong>
            <Text muted small>
              選擇日曆和週曆的起訖時間。
            </Text>
          </div>
          <div className={styles.timeRangeGrid}>
            <Select
              label="開始時間"
              size="md"
              value={String(draftCalendar.startHour)}
              options={START_HOUR_OPTIONS}
              onChange={updateStartHour}
            />
            <Select
              label="結束時間"
              size="md"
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
              size="md"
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
        <div key="calendar-advance" className={styles.row}>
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
                size="md"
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
              {draftCalendar.advanceMinutes === 0 ? "關閉" : `${draftCalendar.advanceMinutes} 分鐘`}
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
              size="md"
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
              彙整未來七天行程與待準備項目。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="md"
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

  const accountingOptions: SearchableRow[] = [
    {
      id: "accounting-currency",
      section: "accounting",
      keywords: "主要幣別 貨幣 新台幣 美元 日圓 記帳 currency",
      node: (
        <div key="accounting-currency" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>主要幣別</strong>
            <Text muted small>
              切換幣別不會換算原有紀錄。
            </Text>
          </div>
          <div className={styles.rowControl}>
            <Select
              label="主要幣別"
              size="md"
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
              可選每月 1 至 28 日。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <NumberField
              hideLabel
              fullWidth
              label="每月結算日"
              size="md"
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
      keywords: "每月個人預算 預算上限 支出 記帳 budget",
      node: (
        <div key="accounting-budget" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>每月個人預算</strong>
            <Text muted small>
              輸入 0 可取消預算上限。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <NumberField
              hideLabel
              fullWidth
              label="每月個人預算"
              size="md"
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
        <div key="accounting-threshold" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>預算提醒門檻</strong>
            <Text muted small>
              <span className={styles.tabularNote}>
                {draftAccounting.monthlyBudget
                  ? `累計支出達 ${formattedThresholdAmount}（${draftAccounting.alertThreshold}%）時通知。`
                  : "設定個人預算後啟用。"}
              </span>
            </Text>
          </div>
          <div className={styles.sliderRowControl}>
            <div className={styles.sliderWrap}>
              <Slider
                label="預算提醒門檻（%）"
                size="md"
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
      id: "accounting-reminder",
      section: "accounting",
      keywords: "月底結算提醒 記帳 通知 settlement reminder",
      node: (
        <div key="accounting-reminder" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>結算日提醒</strong>
            <Text muted small>
              於結算日前一天提醒我補齊當月帳目。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Switch
              size="md"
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

  const securityOptions: SearchableRow[] = [
    ...(accountActions ? [{
      id: "security-google",
      section: "security" as const,
      keywords: "Google 登入 綁定",
      node: (
        <div key="security-google" className={styles.row}>
          <div className={styles.rowInfo}>
            <div className={styles.cardTitleRow}>
              <strong className={styles.rowLabel}>Google 登入</strong>
              <Badge size="sm" tone={accountActions.googleLinked ? "success" : "neutral"}>
                {accountActions.googleLinked ? "已綁定" : "未綁定"}
              </Badge>
            </div>
            <Text muted small>
              {accountActions.googleLinked
                ? `已與 ${savedProfile.email} 綁定，可直接以 Google 登入。`
                : accountActions.googleFailed
                  ? "綁定失敗，請確認 Google 帳號與登入信箱相同。"
                  : "請選擇與登入信箱相同的 Google 帳號。"}
            </Text>
          </div>
          <div className={styles.rowEnd}>
            {!accountActions.googleLinked && (
              <Button
                variant="outline"
                size="md"
                onClick={() => accountActions.linkGoogle().catch((error) => notify(error.message, "danger"))}
              >
                <GoogleMark />
                綁定 Google
              </Button>
            )}
          </div>
        </div>
      ),
    }] : []),
    {
      id: "security-password",
      section: "security",
      keywords: "帳號 安全 登入 變更密碼 password",
      node: (
        <div key="security-password" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>登入密碼</strong>
            <Text muted small>
              至少 8 位，需含大寫英文字母與數字，僅限英數與半形符號。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Button variant="outline" size="md" icon="key" aria-haspopup="dialog" onClick={() => setPasswordOpen(true)}>
              變更密碼
            </Button>
          </div>
        </div>
      ),
    },
    {
      id: "security-two-factor",
      section: "security",
      keywords: "兩步驟驗證 2FA 安全 登入 驗證 security",
      node: (
        <div key="security-two-factor" className={styles.row}>
          <div className={styles.rowInfo}>
            <strong className={styles.rowLabel}>兩步驟驗證</strong>
            <Text muted small>
              {twoFactor ? "在新裝置登入時會要求額外驗證碼。" : "目前僅使用電子郵件與密碼登入。"}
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
              下載個人偏好與成員資料，不含收支或行程。
            </Text>
          </div>
          <div className={styles.rowEnd}>
            <Button size="md" variant="outline" icon="download" onClick={exportSettingsJson}>
              匯出 JSON
            </Button>
          </div>
        </div>
      ),
    },
  ];

  // Delivery services and two-factor authentication are only examples in the UI catalog.
  const visible = (rows: SearchableRow[], hidden: string[]) =>
    accountActions ? rows.filter((row) => !hidden.includes(row.id)) : rows;
  const securityRows = visible(securityOptions, ["security-two-factor"]);
  const calendarRows = visible(calendarOptions, [
    "calendar-channel",
    "calendar-advance",
    "calendar-instant-alert",
    "calendar-weekly-digest",
  ]);
  const accountingRows = visible(accountingOptions, [
    "accounting-threshold",
    "accounting-reminder",
  ]);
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

  const locale = language === "en" ? "en-US" : "zh-TW";
  const localTime = today && time ? new Date(`${today}T${time}:00Z`) : null;

  const otherSessionsCount = sessions.filter((item) => !item.current).length;
  const StageEl = embedded ? "div" : "main";
  const SectionHeadingTag = embedded || insetSidebar?.hasNavbar ? "h2" : "h1";
  const SubHeadingTag = embedded || insetSidebar?.hasNavbar ? "h3" : "h2";

  const navGroups = (
    <>
      {NAV_GROUPS.map((group) => (
        <div key={group.id} className={styles.subNavGroup}>
          <span className={styles.subNavGroupLabel}>
            {language === "en" ? menuEnglish[group.id] : group.label}
          </span>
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
                    setNavOpen(false);
                  }}
                >
                  <Icon name={item.icon} />
                  <span>{language === "en" ? menuEnglish[item.id] : item.label}</span>
                  {item.id === "household" && members.length > 1 && (
                    <span className={styles.subNavCount}>{members.length}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
  const selected = ALL_SECTIONS.find((item) => item.id === activeSection) ?? ALL_SECTIONS[0];

  function pages(items: { id: string; label: string; content: ReactNode }[]) {
    return (
      <Tabs
        key={activeSection}
        label={selected.label}
        items={items}
        selectedIndex={Math.max(0, items.findIndex((item) => item.id === tab))}
        onSelectionChange={(index) => selectSection(activeSection, items[index].id)}
      />
    );
  }

  return (
    <div
      className={styles.workspace}
      data-in-shell={inShell || undefined}
      data-embedded={embedded || undefined}
    >
      <StageEl id={embedded ? undefined : insetSidebar?.mainId} tabIndex={embedded ? undefined : -1} className={styles.panel} style={{ "--settings-width": `${rail.width}px` } as CSSProperties} aria-label="設定工作區">
        <aside className={styles.subNavRail} aria-label="設定分類">
          {rail.handle}
          <div className={styles.railScroll}>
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

              {navGroups}
            </div>
          </div>
        </aside>

        <nav className={styles.mobileNav} aria-label="設定分類">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
            className={styles.categoryTrigger}
          >
            <Icon name={trimmedQuery ? "search" : selected.icon} />
            {trimmedQuery ? "搜尋結果" : language === "en" ? menuEnglish[activeSection] : selected.label}
            <Icon name="unfold-more" />
          </button>
        </nav>

        <div className={styles.contentCol} data-search={!!trimmedQuery || undefined}>
          <div ref={scrollRef} className={styles.scrollArea}>
            <div className={styles.contentInner} key={activeSection} data-animated={animated || undefined}>
              {!trimmedQuery && (
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionHeading}>
                    <SectionHeadingTag className={styles.sectionTitle}>
                      {activeSection === "calendar" && !accountActions ? "行事曆與提醒" : selected.label}
                    </SectionHeadingTag>
                  </div>
                  {activeSection === "appearance" && accountActions && <Text muted small>變更會自動儲存</Text>}
                </div>
              )}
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
                              selectSection(group.section.id, regionalIds.has(group.rows[0].id) ? "region" : "");
                            }}
                          >
                            前往分類
                          </Button>
                        </div>
                        <div className={styles.rowList}>{group.rows.map((row) => row.node)}</div>
                      </section>
                    ))
                  )}
                </>
              ) : activeSection === "profile" ? (
                <>
                  <div className={styles.cardContentRow}>
                    <div className={styles.cardIdentity}>
                      <Avatar name={draftProfile.name || "成"} src={draftProfile.src} size="lg" />
                      <div className={styles.cardMeta}>
                        <div className={styles.cardTitleRow}>
                          <strong className={styles.cardTitle}>
                            {draftProfile.name || "未命名成員"}
                          </strong>
                          <Badge size="sm" tone={draftProfile.role === "管理員" ? "info" : "neutral"}>
                            {draftProfile.role}
                          </Badge>
                        </div>
                        {accountActions?.details && (
                          <Text muted small>
                            {accountActions.details.username}
                          </Text>
                        )}
                      </div>
                    </div>

                    <div className={styles.rowEnd}>
                      <Popover label="更換頭像" icon="edit-outline" variant="outline">
                        {({ close }) => (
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
                                  onClick={() => {
                                    setDraftProfile((prev) => ({ ...prev, src: preset.src }));
                                    close();
                                  }}
                                >
                                  <Avatar name={draftProfile.name || "成"} src={preset.src} size="lg" />
                                </button>
                              );
                            })}
                          </fieldset>
                        )}
                      </Popover>
                    </div>
                  </div>

                  {accountActions ? (
                    <>
                      <section className={styles.profileSection} aria-labelledby={`${uid}-account-id-heading`}>
                        <SubHeadingTag id={`${uid}-account-id-heading`} className={styles.profileSectionTitle}>
                          帳號識別
                        </SubHeadingTag>
                        <div className={styles.rowList}>{accountIdentityRows.map((row) => row.node)}</div>
                      </section>
                      <section className={styles.profileSection} aria-labelledby={`${uid}-personal-heading`}>
                        <SubHeadingTag id={`${uid}-personal-heading`} className={styles.profileSectionTitle}>
                          個人資料
                        </SubHeadingTag>
                        <div className={styles.rowList}>{profileDetailRows.map((row) => row.node)}</div>
                      </section>
                    </>
                  ) : (
                    <div className={styles.rowList}>{profileRows.map((row) => row.node)}</div>
                  )}
                </>
              ) : activeSection === "appearance" ? (
                pages([
                  {
                    id: "",
                    label: "主題與版面",
                    content: <div className={styles.rowList}>{layoutRows.map((row) => row.node)}</div>,
                  },
                  {
                    id: "region",
                    label: "語言與時間",
                    content: (
                      <div className={styles.rowList}>
                        {localTime && (
                          <div className={styles.dateExample}>
                            <strong>
                              {localTime.toLocaleDateString(locale, {
                                weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
                              })}
                            </strong>
                            <time>
                              {localTime.toLocaleTimeString(locale, {
                                hour: "numeric", minute: "2-digit", timeZone: "UTC",
                                hourCycle: timeFormat === "12h" ? "h12" : "h23",
                              })}
                            </time>
                          </div>
                        )}
                        {regionalRows.map((row) => row.node)}
                      </div>
                    ),
                  },
                ])
              ) : activeSection === "household" ? (
                pages([
                  {
                    id: "",
                    label: "空間設定",
                    content: <div className={styles.rowList}>{householdRows.map((row) => row.node)}</div>,
                  },
                  {
                    id: "members",
                    label: "成員管理",
                    content: (
                      <section className={styles.groupBlock} aria-labelledby={`${uid}-members-heading`}>
                        <div className={styles.groupHeader}>
                          <div className={styles.groupTitleWrap}>
                            <SubHeadingTag id={`${uid}-members-heading`} className={styles.groupTitle}>
                              成員
                            </SubHeadingTag>
                            <span className={styles.groupMeta}>{members.length} 位</span>
                          </div>
                          {isAdmin && (
                            <Button size="sm" icon="add" onClick={() => setAddMemberOpen(true)}>
                              新增成員
                            </Button>
                          )}
                        </div>

                        {isAdmin && accountActions?.applications.map(row=><div key={row.id} className={styles.row}>
                          <div className={styles.rowInfo}><strong className={styles.rowLabel}>待審核</strong><Text>{row.email}</Text></div>
                          <div className={styles.rowEnd}>
                            <Button size="sm" variant="outline" onClick={()=>accountActions.review(row.id,false)}>拒絕</Button>
                            <Button size="sm" onClick={()=>accountActions.review(row.id,true)}>核准</Button>
                          </div>
                        </div>)}
                        <ul className={styles.entityList}>
                          {members.map((member) => {
                            const isSelf = member.id === savedProfile.id;
                            return (
                              <li key={member.id} className={styles.entityRow}>
                                <div className={styles.entityMain}>
                                  <Avatar name={member.name} src={member.src} size="lg" />
                                  <div className={styles.entityCopy}>
                                    <div className={styles.entityTitleRow}>
                                      <span className={styles.entityTitle}>{member.name}</span>
                                      <Text small muted>
                                        {member.role}
                                      </Text>
                                      {isSelf && (
                                        <Badge size="sm" tone="info">
                                          目前帳號
                                        </Badge>
                                      )}
                                    </div>
                                    <Text muted small>
                                      {[member.email, member.note].filter(Boolean).join("，")}
                                    </Text>
                                  </div>
                                </div>

                                {isAdmin && !isSelf && (
                                  <IconButton
                                    size="sm"
                                    icon="delete-outline"
                                    label={`移除 ${member.name}`}
                                    onClick={() => setRemovingMember(member)}
                                  />
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ),
                  },
                ])
              ) : activeSection === "calendar" ? (
                <>
                  {today && <WeekPreview today={today} prefs={draftCalendar} language={language} timeFormat={timeFormat} />}
                  <div className={styles.rowList}>{calendarRows.map((row) => row.node)}</div>
                </>
              ) : activeSection === "accounting" ? (
                <>
                  <div className={styles.budgetPreview}>
                    <div>
                      <Text muted small>每月預算</Text>
                      <strong data-amount={!!draftAccounting.monthlyBudget}>{draftAccounting.monthlyBudget ? formattedBudget : "未設定"}</strong>
                    </div>
                    <div>
                      <Text muted small>結算日期</Text>
                      <strong>每月 {draftAccounting.settlementDay} 日</strong>
                    </div>
                  </div>
                  <div className={styles.rowList}>{accountingRows.map((row) => row.node)}</div>
                </>
              ) : (
                pages([
                  {
                    id: "",
                    label: "登入與備份",
                    content: <div className={styles.rowList}>{securityRows.map((row) => row.node)}</div>,
                  },
                  {
                    id: "devices",
                    label: "登入裝置",
                    content: (
                      <section className={styles.groupBlock} aria-labelledby={`${uid}-devices-heading`}>
                        <div className={styles.groupHeader}>
                          <div className={styles.groupTitleWrap}>
                            <SubHeadingTag id={`${uid}-devices-heading`} className={styles.groupTitle}>
                              登入紀錄
                            </SubHeadingTag>
                            <span className={styles.groupMeta}>{sessions.length} 筆</span>
                          </div>
                          {otherSessionsCount > 0 && (
                            <Button size="sm" variant="outline" onClick={signOutOtherSessions}>
                              登出其他裝置
                            </Button>
                          )}
                        </div>

                        <ul className={styles.entityList}>
                          {sessions.slice(firstSession, firstSession + SESSIONS_PER_PAGE).map((session) => (
                            <li key={session.id} className={styles.entityRow}>
                              <Icon name={deviceIcon(session.device)} size="lg" />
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
                                    {session.location} {session.lastActive}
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
                        {pageCount > 1 && (
                          <Pagination page={currentPage} pages={pageCount} onChange={setSessionPage} />
                        )}
                      </section>
                    ),
                  },
                ])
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
                </div>
                <div className={styles.saveBarActions}>
                  <FormActions
                    size="sm"
                    pending={saving}
                    cancelLabel="捨棄變更"
                    onCancel={discardAllChanges}
                    onConfirm={saveAllChanges}
                    submitLabel="儲存變更"
                  />
                </div>
              </div>
            </section>
          )}
        </div>
      </StageEl>

      <Drawer title="設定分類" side="left" open={navOpen} onClose={() => setNavOpen(false)}>
        <div className={styles.subNavList}>{navGroups}</div>
      </Drawer>

      <Dialog title="變更登入密碼" open={passwordOpen} pending={passwordPending} onClose={closePassword}>
        <div className={styles.dialogIdentity} data-inline={dialogLayout === "inline"}>
          <Avatar name={savedProfile.name} src={savedProfile.src} size="lg" />
          <div className={styles.cardMeta}>
            <strong className={styles.cardTitle}>{savedProfile.name}</strong>
            <Text muted small>{savedProfile.email}</Text>
          </div>
        </div>
        <Form label="變更登入密碼" onSubmit={handlePasswordSubmit}>
          <div className={styles.dialogBody}>
            <TextField
              id={`${uid}-current-pw`}
              label="目前密碼"
              type="password"
              layout={dialogLayout}
              size="lg"
              revealable
              autoComplete="current-password"
              value={currentPassword}
              error={passwordErrors.current}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setPasswordFailed(false);
                if (passwordErrors.current || passwordErrors.next) {
                  setPasswordErrors((prev) => ({ ...prev, current: undefined, next: undefined }));
                }
              }}
            />
            <TextField
              id={`${uid}-new-pw`}
              label="新密碼"
              type="password"
              layout={dialogLayout}
              size="lg"
              revealable
              aria-describedby={`${uid}-password-rules`}
              autoComplete="new-password"
              value={newPassword}
              error={passwordErrors.next}
              onChange={(event) => {
                setNewPassword(event.target.value);
                if (passwordErrors.next || passwordErrors.confirm) {
                  setPasswordErrors((prev) => ({ ...prev, next: undefined, confirm: undefined }));
                }
              }}
            />
            <TextField
              id={`${uid}-confirm-pw`}
              label="確認新密碼"
              type="password"
              layout={dialogLayout}
              size="lg"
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
            <div
              data-inline={dialogLayout === "inline"}
              className={styles.passwordStrengthWrap}
            >
              <PasswordStrength
                id={`${uid}-password-rules`}
                value={newPassword}
                confirmValue={confirmPassword}
                showConfirm
                compact
              />
            </div>
            {passwordFailed && <p role="alert">無法更新密碼。請確認目前密碼後再試一次。</p>}
            <FormActions
              onCancel={closePassword}
              pending={passwordPending}
              pendingLabel="更新中…"
              submitLabel="更新密碼"
            />
          </div>
        </Form>
      </Dialog>

      <Dialog
        title="新增成員"
        open={addMemberOpen}
        pending={addingMember}
        onClose={closeAddMember}
      >
        <Form label="新增成員" onSubmit={handleAddMemberSubmit}>
          <div className={styles.dialogBody}>
            <TextField
              id={`${uid}-addMember-name`}
              label="成員名稱"
              maxLength={100}
              layout={dialogLayout}
              size="lg"
              value={addMemberName}
              error={addMemberErrors.name}
              onChange={(event) => {
                setAddMemberName(event.target.value);
                if (addMemberErrors.name)
                  setAddMemberErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
            <TextField
              id={`${uid}-addMember-email`}
              label="電子郵件"
              maxLength={254}
              type="email"
              layout={dialogLayout}
              size="lg"
              value={addMemberEmail}
              error={addMemberErrors.email}
              onChange={(event) => {
                setAddMemberEmail(event.target.value);
                if (addMemberErrors.email)
                  setAddMemberErrors((prev) => ({ ...prev, email: undefined }));
              }}
            />
            {accountActions && (
              <>
                <TextField
                  id={`${uid}-initial-password`}
                  label="初始密碼"
                  type="password"
                  autoComplete="new-password"
                  layout={dialogLayout}
                  size="lg"
                  revealable
                  value={initialPassword}
                  aria-describedby={`${uid}-initial-rules`}
                  error={
                    initialPassword && !evaluatePassword(initialPassword).valid
                      ? passwordError(initialPassword)
                      : undefined
                  }
                  onChange={(event) => setInitialPassword(event.target.value)}
                />
                <div
                  data-inline={dialogLayout === "inline"}
                  className={styles.passwordStrengthWrap}
                >
                  <PasswordStrength id={`${uid}-initial-rules`} value={initialPassword} compact />
                </div>
              </>
            )}
            {addMemberFailed && <p role="alert">無法確認是否已新增成員。請檢查連線與成員名單後再試。</p>}
            <FormActions
              onCancel={closeAddMember}
              disabled={Boolean(accountActions && !evaluatePassword(initialPassword).valid)}
              pending={addingMember}
              pendingLabel="新增中…"
              submitLabel="新增成員"
            />
          </div>
        </Form>
      </Dialog>

      <ConfirmDialog
        title="移除成員"
        message={`確定要將「${removingMember?.name}」移出「${savedHousehold.name}」嗎？對方將無法登入，所有裝置也會登出。`}
        confirmLabel="確認移除"
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        onConfirm={confirmRemoveMember}
      />

      {toast}
    </div>
  );
}
