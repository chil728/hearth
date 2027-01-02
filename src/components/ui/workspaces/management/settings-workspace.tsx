"use client";

import { emailError, evaluatePassword, genders, passwordError } from "@/domain/account-fields";
import { useDraftStore, useExitPrompt, useUnsavedChanges } from "../../patterns/unsaved-changes";
import { useSettingsDraft } from "./settings-workspace-draft";
import { ConfirmDialog, FormActions } from "../../patterns/actions";

import { usePanelWidth } from "../../composites/layout/resize";

import {
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type Ref,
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
} from "../../primitives/base";
import { Alert, Dialog, Drawer, EmptyState, type Notify, Popover, useToast } from "../../composites/feedback/feedback";
import { Form, SegmentedControl, Switch, TextArea, TextField } from "../../primitives/fields";
import { PasswordStrength } from "../../primitives/password-strength";
import { NumberField, Slider } from "../../composites/forms/inputs";
import {
  type InsetShellLanguage,
  type InsetShellScale,
  type InsetSidebarMode,
  useInsetSidebar,
} from "../../patterns/inset-shell";
import { Pagination, Tabs } from "../../composites/layout/navigation";
import { DropdownMenu, Select } from "../../composites/forms/pickers";
import { SearchField } from "../../primitives/search";
import { type Theme, ThemeSwitch } from "../../primitives/theme";
import {
  AccountingPreferences,
  CalendarPreferences,
  CURRENCY_OPTIONS,
  CURRENCY_PREFIX,
  SetupRow,
} from "./preference-fields";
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

type SaveResult = {
  home?: boolean;
  preferences?: boolean;
  user?: boolean;
  message?: string;
};

type ReportError = (message: string) => void;
type AppearanceChange<T> = ((value: T) => void) | ((value: T) => Promise<boolean>);

export type SettingsWorkspaceProps = {
  firstSearchResultRef?: Ref<HTMLButtonElement>;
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
  onThemeChange?: AppearanceChange<Theme>;
  scale?: InsetShellScale;
  onScaleChange?: AppearanceChange<InsetShellScale>;
  language?: InsetShellLanguage;
  onLanguageChange?: AppearanceChange<InsetShellLanguage>;
  sidebarMode?: InsetSidebarMode;
  onSidebarModeChange?: AppearanceChange<InsetSidebarMode>;
  query?: string;
  onQueryChange?: (query: string) => void;
  accountActions?: {
    preferences: object;
    details?: { username: string; age: number; gender: string };
    applications: { id: string; email: string }[];
    review: (id: string, approve: boolean, onError: ReportError) => Promise<boolean>;
    googleLinked: boolean;
    googleFailed: boolean;
    linkGoogle: () => Promise<void>;
    save: (changes: {
      profile?: SettingsProfile;
      details?: { age: number; gender: (typeof genders)[number] };
      calendar?: SettingsCalendarPrefs;
      accounting?: SettingsAccountingPrefs;
      home?: SettingsHousehold;
    }) => Promise<SaveResult>;
    add: (name: string, email: string, password: string, onError: ReportError) => Promise<boolean>;
    remove: (id: string) => Promise<boolean>;
    password: (current: string, password: string, onError: ReportError) => Promise<boolean>;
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
  onNotify?: Notify;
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

const CHANNEL_OPTIONS = [
  { value: "push", label: "裝置推播" },
  { value: "email", label: "電子郵件" },
  { value: "both", label: "推播與信件" },
  { value: "in-app", label: "僅站內提示" },
] as const;

const SCALE_OPTIONS = [
  { value: "sm", label: "較小" },
  { value: "md", label: "標準" },
  { value: "lg", label: "較大" },
] as const satisfies readonly { value: InsetShellScale; label: string }[];

const LANGUAGE_OPTIONS = [
  { value: "zh-Hant", label: "繁體中文" },
  { value: "en", label: "English" },
] as const satisfies readonly { value: InsetShellLanguage; label: string }[];

const SIDEBAR_MODE_OPTIONS = [
  { value: "expanded", label: "展開" },
  { value: "icon", label: "圖示" },
  { value: "hidden", label: "隱藏" },
] as const;

const TIME_FORMAT_OPTIONS = [
  { value: "24h", label: "24 小時制" },
  { value: "12h", label: "12 小時制" },
] as const;

type Destination = {
  section: SettingsSectionId;
  tab?: string;
  field?: string;
};

type Match = Destination & { label: string };

function findSettings(
  query: string, admin: boolean, live: boolean, details: boolean, hasBudget: boolean,
) {
  const matches: Match[] = [];
  if (!query) return matches;

  function add(target: Destination, label: string, terms = "") {
    if (`${label} ${terms}`.toLowerCase().includes(query)) matches.push({ ...target, label });
  }

  for (const group of NAV_GROUPS) {
    for (const section of group.items) {
      add({ section: section.id }, section.label, `${menuEnglish[section.id]} ${group.label} ${menuEnglish[group.id]}`);
    }
  }
  add({ section: "profile", field: "avatar" }, "更換頭像", "avatar");
  add({ section: "profile", field: "name" }, "顯示名稱", "姓名 name");
  add({ section: "profile", field: "email" }, "電子郵件", "信箱 email");
  if (details) {
    add({ section: "profile", field: "username" }, "用戶名", "帳號 username");
    add({ section: "profile", field: "age" }, "年齡", "歲 age");
    add({ section: "profile", field: "gender" }, "性別", "gender");
  }
  add({ section: "profile", field: "phone" }, "聯絡電話", "手機 phone");
  add({ section: "profile", field: "note" }, "個人備註", "分工 簡介 note");

  add({ section: "security", tab: "" }, "登入方式", "sign in");
  if (live) add({ section: "security", field: "google" }, "Google 登入", "綁定");
  else add({ section: "security", field: "twoFactor" }, "兩步驟驗證", "2FA");
  add({ section: "security", field: "password" }, "變更密碼", "登入密碼 password");
  add({ section: "security", tab: "devices" }, "登入裝置", "登入紀錄 本機 登出 devices sessions");

  add({ section: "appearance", tab: "" }, "主題與版面");
  add({ section: "appearance", field: "theme" }, "外觀主題", "深色 淺色 跟隨系統 theme dark light");
  add({ section: "appearance", field: "scale" }, "顯示大小", "字體大小 介面大小 較小 標準 較大 scale font size");
  add({ section: "appearance", field: "sidebar" }, "桌面側邊欄", "側欄 展開 圖示 隱藏 sidebar");
  add({ section: "appearance", tab: "region" }, "語言與時間");
  add({ section: "appearance", tab: "region", field: "language" }, "導覽與日期語言", "繁體中文 english language");
  add({ section: "appearance", tab: "region", field: "timeFormat" }, "時間格式", "24 小時制 12 小時制 time format");

  add({ section: "calendar", field: "weekStart" }, "每週起始日", "週日 週一 week start");
  add({ section: "calendar", field: "density" }, "時間格密度", "精簡 標準 高度 density");
  add({ section: "calendar", field: "startHour" }, "開始時間", "顯示時間區間 hours");
  add({ section: "calendar", field: "endHour" }, "結束時間", "顯示時間區間 hours");
  add({ section: "calendar", field: "showWeekends" }, "顯示週末", "週六 週日 weekends");
  if (!live) {
    add({ section: "calendar", field: "channel" }, "通知管道", "推播 電子郵件 notification channel");
    add({ section: "calendar", field: "advance" }, "預設提前提醒", "分鐘 reminder");
    add({ section: "calendar", field: "instant" }, "行程異動通知", "提醒 alert");
    add({ section: "calendar", field: "digest" }, "每週摘要", "digest");
  }

  add({ section: "accounting", field: "currency" }, "主要幣別", "貨幣 新台幣 美元 日圓 港幣 currency");
  add({ section: "accounting", field: "monthlyBudget" }, "每月個人預算", "預算上限 支出 budget");
  add({ section: "accounting", field: "settlementDay" }, "每月結算日", "記帳週期 本期至今 settlement");
  if (!live) {
    if (hasBudget) add({ section: "accounting", field: "threshold" }, "預算提醒門檻", "超支 警告 threshold");
    add({ section: "accounting", field: "reminder" }, "結算日提醒", "月底 通知");
  }

  add({ section: "household", tab: "" }, "空間設定", admin ? "共享空間" : "個人空間");
  add({ section: "household", field: "home" }, "空間名稱", "家庭名稱 household space name");
  add({ section: "household", field: "timezone" }, "空間時區", "台北 地區 timezone");
  add({ section: "household", field: "export" }, "匯出設定", "備份 JSON 下載 export");
  add({ section: "household", tab: "members" }, admin ? "成員管理" : "成員名單", "members");
  if (admin) add({ section: "household", tab: "members", field: "add" }, "新增成員", "加入 邀請");

  // Exact names win over incidental keyword matches when Enter selects the first hit.
  return matches.sort((a, b) => Number(b.label === query) - Number(a.label === query));
}

function ApplicationReview({
  id, email, review, notify,
}: {
  id: string;
  email: string;
  review: NonNullable<SettingsWorkspaceProps["accountActions"]>["review"];
  notify: Notify;
}) {
  const [pending, setPending] = useState<"approve" | "reject">();
  const [confirm, setConfirm] = useState<"approve" | "reject">();
  const [error, setError] = useState("");
  async function act(approve: boolean) {
    if (pending) return;
    setPending(approve ? "approve" : "reject");
    setError("");
    try {
      if (await review(id, approve, setError)) {
        notify(approve ? `已核准 ${email} 加入` : `已拒絕 ${email} 的申請`, "success");
      }
    } finally {
      setPending(undefined);
      setConfirm(undefined);
    }
  }

  return (
    <li>
      <div className={styles.actionRow}>
        <span>{email}</span>
        <div className={styles.actions}>
          <Button variant="ghost" tone="danger" disabled={!!pending} aria-haspopup="dialog"
            onClick={() => setConfirm("reject")}>拒絕</Button>
          <Button tone="success" disabled={!!pending} aria-busy={pending === "approve"}
            aria-haspopup="dialog" onClick={() => setConfirm("approve")}>{pending === "approve" ? "核准中…" : "核准加入"}</Button>
        </div>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <ConfirmDialog
        title={confirm === "approve" ? "核准加入申請" : "拒絕加入申請"}
        message={confirm === "approve" ? `允許 ${email} 以成員身分加入空間？` : `拒絕後會刪除 ${email} 的申請，對方可以重新申請。`}
        tone={confirm === "approve" ? "success" : "danger"}
        confirmLabel={confirm === "approve" ? "確認核准" : "確認拒絕"}
        open={!!confirm}
        onClose={() => setConfirm(undefined)}
        onConfirm={() => act(confirm === "approve")}
      />
    </li>
  );
}

const conflictLabels: Record<string, string> = {
  name: "名稱", phone: "聯絡電話", note: "個人備註", src: "頭像", email: "電子郵件",
  age: "年齡", gender: "性別", timezone: "空間時區", currency: "主要幣別",
  monthlyBudget: "每月個人預算", settlementDay: "結算日", weekStart: "每週起始日",
  showWeekends: "顯示週末", density: "時間格密度", startHour: "開始時間", endHour: "結束時間",
};

function settingValue(key: string, value: unknown) {
  if (typeof value === "boolean") return value ? "開啟" : "關閉";
  if (key === "src") return AVATAR_PRESETS.find((item) => item.src === value)?.label ?? "—";
  if (key === "timezone") return TIMEZONE_OPTIONS.find((item) => item.value === value)?.label ?? String(value);
  if (key === "monthlyBudget" && value === 0) return "不限額";
  if (key === "startHour" || key === "endHour") return `${String(value).padStart(2, "0")}:00`;
  if (key !== "weekStart" && key !== "density") return String(value || "—");
  return [
    { value: "sun", label: "週日" }, { value: "mon", label: "週一" },
    { value: "comfortable", label: "標準" }, { value: "compact", label: "精簡" },
  ].find((option) => option.value === value)?.label ?? String(value);
}

const editors = {
  profile: { label: "個人資料", field: "name" },
  household: { label: "空間設定", field: "home" },
  calendar: { label: "行事曆偏好", field: "weekStart" },
  accounting: { label: "記帳偏好", field: "currency" },
};
type Editor = keyof typeof editors;

export function SettingsWorkspace({
  firstSearchResultRef,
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
  onNotify,
  embedded = false,
}: SettingsWorkspaceProps) {
  const rail = usePanelWidth("設定分類寬度", 204, 176, 320, settingsWidth, onSettingsWidthChange);
  const uid = useId();
  const insetSidebar = useInsetSidebar();
  const inShell = Boolean(insetSidebar);
  const scrollRef = useRef<HTMLDivElement>(null);
  const destination = useRef<Destination | null>(null);
  const { notify: localNotify, toast } = useToast();
  const notify = onNotify ?? localNotify;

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


  const [uncontrolledTheme, setTheme] = useState<Theme>("system");
  const theme = controlledTheme ?? uncontrolledTheme;
  const [uncontrolledScale, setScale] = useState<InsetShellScale>("md");
  const scale = controlledScale ?? uncontrolledScale;
  const [uncontrolledLanguage, setLanguage] = useState<InsetShellLanguage>("zh-Hant");
  const language = controlledLanguage ?? uncontrolledLanguage;
  const [uncontrolledMode, setMode] = useState<InsetSidebarMode>("expanded");
  const sidebarMode = controlledSidebarMode ?? insetSidebar?.mode ?? uncontrolledMode;
  const [localTimeFormat, setTimeFormat] = useState(initialTimeFormat);
  const timeFormat = accountActions ? initialTimeFormat : localTimeFormat;

  const [failedAppearance, setFailedAppearance] = useState<string[]>([]);
  const appearanceRequests = useRef(new Map<string, symbol>());
  const [applying, setApplying] = useState(0);
  async function applyAppearance(label: string, action: () => ReturnType<AppearanceChange<unknown>>) {
    const request = Symbol();
    appearanceRequests.current.set(label, request);
    setFailedAppearance((fields) => fields.filter((field) => field !== label));
    setApplying((count) => count + 1);
    let failed = false;
    try {
      failed = (await action()) === false;
    } catch {
      failed = true;
    } finally {
      // A later choice supersedes a failure for this field only.
      if (appearanceRequests.current.get(label) === request) {
        appearanceRequests.current.delete(label);
        if (failed) setFailedAppearance((fields) => [...fields, label]);
      }
      setApplying((count) => count - 1);
    }
  }

  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [reviewChanges, setReviewChanges] = useState(false);
  const [editing, setEditing] = useState<Editor>();
  const editorRef = useRef<HTMLDivElement>(null);
  const [profileErrors, setProfileErrors] = useState<{ name?: string; email?: string }>({});
  const [householdError, setHouseholdError] = useState<string>();
  const [localMembers, setLocalMembers] = useState(initialMembers);
  const members = accountActions || onMembersChange ? initialMembers : localMembers;
  const setMembers = onMembersChange ?? setLocalMembers;
  const isAdmin = initialProfile.role === "管理員";

  const sync = Boolean(accountActions) && !saving;
  const profile = useSettingsDraft(initialProfile, sync, "profile");
  const details = useSettingsDraft({
    age: accountActions?.details?.age, gender: accountActions?.details?.gender,
  }, sync, "details");
  const household = useSettingsDraft(initialHousehold, sync, "household");
  const calendar = useSettingsDraft(initialCalendarPrefs, sync, "calendar");
  const accounting = useSettingsDraft(initialAccountingPrefs, sync, "accounting");
  const { saved: savedProfile, draft: draftProfile } = profile;
  const { saved: savedHousehold, draft: draftHousehold } = household;
  const draftCalendar = calendar.draft;
  const draftAccounting = accounting.draft;
  const profileDirty = profile.dirty || details.dirty;
  const drafts = [profile, details, household, calendar, accounting];
  const anyDirty = drafts.some((item) => item.dirty);
  const scopes = [
    household.dirty && "空間",
    calendar.dirty && "行事曆",
    accounting.dirty && "記帳偏好",
    profileDirty && "個人資料",
  ].filter(Boolean).join("、");
  const groups = { profile: [profile, details], household: [household], calendar: [calendar], accounting: [accounting] };
  const changes = {
    pending: saving,
    save: () => drafts.every((draft) => draft.keep()),
    discard: () => {
      for (const draft of drafts) if (draft.resumed) draft.clear();
    },
  };
  const exit = useExitPrompt("離開設定編輯？", changes);
  useUnsavedChanges(!embedded && (anyDirty || saving), changes);

  function finishEditing() {
    for (const draft of drafts) draft.discard();
    setEditing(undefined);
    setProfileErrors({});
    setHouseholdError(undefined);
    setSaveError("");
  }

  function requestClose() {
    if (savingRef.current) return;
    if (anyDirty) exit.request(finishEditing);
    else {
      changes.discard();
      finishEditing();
    }
  }

  function edit(section: Editor, field: string = editors[section].field) {
    destination.current = { section, field };
    for (const item of groups[section]) item.resume();
    setEditing(section);
  }

  function editButton(section: Editor) {
    const parked = groups[section].some((item) => item.parked);
    return (
      <Button variant="secondary" icon="edit-outline" aria-haspopup="dialog" onClick={() => edit(section)}>
        {parked ? "繼續編輯草稿" : `編輯${editors[section].label}`}
      </Button>
    );
  }

  const conflicts = drafts.flatMap((scope) => scope.conflicts.map(({ key, before, after }) => ({
    label: key === "name" ? (scope === household ? "空間名稱" : "顯示名稱") : conflictLabels[key] ?? key,
    before: settingValue(key, before),
    after: settingValue(key, after),
  })));
  if (!anyDirty && saveError) setSaveError("");

  function resolveConflicts(useLatest: boolean) {
    for (const draft of drafts) draft.resolve(useLatest);
    setReviewChanges(false);
    setSaveError("");
  }

  function openSetting(target: Destination) {
    destination.current = target;
    if (target.field && target.section in editors &&
        !["username", "add", "export"].includes(target.field) &&
        !(target.field === "email" && accountActions)) {
      edit(target.section as Editor, target.field);
    }
    if (trimmedQuery) updateQuery("");
    if (target.section !== activeSection || tab !== (target.tab ?? "")) {
      selectSection(target.section, target.tab);
    }
  }

  // In the app a history change can render later than clearing search. Wait for
  // both steps before focusing, including when the result lives in a second tab.
  useLayoutEffect(() => {
    const target = destination.current;
    const host = editing ? editorRef.current : scrollRef.current;
    if (!target || !host || trimmedQuery || (editing ? target.section !== editing :
        target.section !== activeSection || (target.tab ?? "") !== tab)) return;
    const region = target.field
      ? host.querySelector<HTMLElement>(`[data-setting="${target.field}"]`)
      : host.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
        ?? host.querySelector<HTMLElement>(activeSection === "profile" ? "[data-heading]" : "[data-setting]");
    if (!region) return;
    destination.current = null;
    const input = region.querySelector<HTMLElement>(
      'input:checked, input:not([type="hidden"], [type="radio"]), textarea',
    );
    const focus = input ?? region.querySelector<HTMLElement>("button:enabled") ?? region;
    focus.focus({ preventScroll: true });
    region.scrollIntoView({ block: "nearest" });
  });

  // Security states
  const [twoFactor, setTwoFactor] = useState(initialTwoFactor);
  const [localSessions, setSessions] = useState<readonly SettingsDeviceSession[]>(initialSessions);
  const sessions = [...(accountActions ? initialSessions : localSessions)].sort(
    (a, b) => Number(!!b.current) - Number(!!a.current),
  );
  const [revoke, setRevoke] = useState<SettingsDeviceSession | "others" | null>(null);
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState("");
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
  const [passwordFailed, setPasswordFailed] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addMemberName, setAddMemberName] = useState("");
  const [addMemberEmail, setAddMemberEmail] = useState("");
  const [addMemberFailed, setAddMemberFailed] = useState("");
  const [addMemberErrors, setAddMemberErrors] = useState<{ name?: string; email?: string }>({});
  const [removingMember, setRemovingMember] = useState<SettingsMember | null>(null);

  async function saveAllChanges() {
    if (!anyDirty || savingRef.current) return;
    if (conflicts.length) {
      setReviewChanges(true);
      return;
    }
    const name = draftProfile.name.trim() ? undefined : "請輸入顯示名稱。";
    const email = accountActions ? undefined : emailError(draftProfile.email);
    const homeIssue = household.dirty && !draftHousehold.name.trim() ? "請輸入空間名稱。" : undefined;
    setProfileErrors({ name, email });
    setHouseholdError(homeIssue);
    if (name || email || homeIssue) {
      if (name || email) edit("profile", name ? "name" : "email");
      else edit("household");
      return;
    }

    const cleanProfile = {
      ...draftProfile,
      name: draftProfile.name.trim(),
      email: draftProfile.email.trim(),
      phone: draftProfile.phone.trim(),
      note: draftProfile.note.trim(),
    };
    const cleanHousehold = { ...draftHousehold, name: draftHousehold.name.trim() };
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const result: SaveResult = accountActions
        ? await accountActions.save({
            profile: profile.dirty ? cleanProfile : undefined,
            details: details.dirty && details.draft.age && details.draft.gender
              ? {
                  age: details.draft.age,
                  gender: details.draft.gender as (typeof genders)[number],
                }
              : undefined,
            home: household.dirty ? cleanHousehold : undefined,
            calendar: calendar.dirty ? draftCalendar : undefined,
            accounting: accounting.dirty ? draftAccounting : undefined,
          })
        : { home: true, preferences: true, user: true };

      if (result.home && household.dirty) {
        household.commit(cleanHousehold);
        onHouseholdSave?.(cleanHousehold);
      }
      if (result.preferences && calendar.dirty) {
        calendar.commit();
        onCalendarSave?.(draftCalendar);
      }
      if (result.preferences && accounting.dirty) {
        accounting.commit();
        onAccountingSave?.(draftAccounting);
      }
      if (result.user && details.dirty) details.commit();
      if (result.user && profile.dirty) {
        profile.commit(cleanProfile);
        if (!accountActions) {
          setMembers((prev) => prev.map((member) =>
            member.id === cleanProfile.id ? { ...member, ...cleanProfile } : member,
          ));
        }
        onProfileSave?.(cleanProfile);
      }

      const completed: string[] = [];
      const failed: string[] = [];
      if (household.dirty) (result.home ? completed : failed).push("空間");
      if (calendar.dirty) (result.preferences ? completed : failed).push("行事曆");
      if (accounting.dirty) (result.preferences ? completed : failed).push("記帳偏好");
      if (profileDirty) (result.user ? completed : failed).push("個人資料");
      if (!failed.length) {
        setEditing(undefined);
        notify("已儲存設定變更", "success");
      } else {
        const done = completed.length ? `${completed.join("、")}已儲存，` : "";
        const status = result.message?.includes("無法確認") ? "尚未確認" : "未儲存";
        setSaveError(`${done}${failed.join("、")}${status}。${result.message || "請再試一次。"}`);
      }
    } catch {
      setSaveError("無法確認儲存結果。請先核對最新資料。");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const memberStore = useDraftStore<{ name: string; email: string }>("member");
  const memberDirty = !!(addMemberName || addMemberEmail || initialPassword);
  const memberChanges = {
    save: addMemberName || addMemberEmail
      ? () => memberStore.save({ name: addMemberName, email: addMemberEmail })
      : undefined,
    discard: () => memberStore.clear(),
    pending: addingMember,
    notice: addMemberName || addMemberEmail
      ? "草稿只在目前分頁保留成員名稱和電子郵件，初始密碼需重新輸入。"
      : "初始密碼不會存入草稿，離開後須重新輸入。",
  };
  const memberExit = useExitPrompt("離開新增成員？", memberChanges);
  useUnsavedChanges(addMemberOpen && (memberDirty || addingMember), memberChanges);

  const passwordDirty = !!(currentPassword || newPassword || confirmPassword);
  const passwordChanges = {
    pending: passwordPending,
    notice: "密碼不會存入草稿，離開後須重新輸入。",
  };
  const passwordExit = useExitPrompt("離開密碼變更？", passwordChanges);
  useUnsavedChanges(passwordOpen && (passwordDirty || passwordPending), passwordChanges);

  function requestPasswordClose() {
    if (passwordDirty) passwordExit.request(closePassword);
    else closePassword();
  }

  function openMember() {
    const kept = memberStore.read();
    setAddMemberName(kept?.name ?? "");
    setAddMemberEmail(kept?.email ?? "");
    setAddMemberOpen(true);
  }

  function requestMemberClose() {
    if (memberDirty) memberExit.request(closeAddMember);
    else {
      memberStore.clear();
      closeAddMember();
    }
  }

  // Member actions
  function closeAddMember() {
    setAddMemberName("");
    setAddMemberEmail("");
    setInitialPassword("");
    setAddMemberOpen(false);
    setAddMemberFailed("");
    setAddMemberErrors({});
  }

  async function handleAddMemberSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin || addingMember || (accountActions && !evaluatePassword(initialPassword).valid))
      return;
    setAddMemberFailed("");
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
        if (!(await accountActions.add(trimmedName, trimmedEmail, initialPassword, setAddMemberFailed))) {
          return;
        }
      } finally {
        setAddingMember(false);
      }
    } else setMembers((prev) => [...prev, created]);
    memberStore.clear();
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
    setPasswordFailed("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordErrors({});
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordPending) return;
    setPasswordFailed("");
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
      if (accountActions && !(await accountActions.password(currentPassword, newPassword, setPasswordFailed))) {
        return;
      }
      closePassword();
      notify("已更新登入密碼", "success");
    } finally {
      setPasswordPending(false);
    }
  }

  async function linkGoogle() {
    if (linking || !accountActions) return;
    setLinking(true);
    setLinkError("");
    try {
      await accountActions.linkGoogle();
    } catch (error) {
      setLinking(false);
      setLinkError(error instanceof Error && !(error instanceof TypeError)
        ? error.message : "無法連線至 Google，請再試一次。");
    }
  }

  async function signOut() {
    if (!revoke) return;
    const id = revoke === "others" ? revoke : revoke.id;
    if (accountActions && !(await accountActions.revoke(id))) return;
    setSessions((prev) => prev.filter((item) => id === "others" ? item.current : item.id !== id));
    if (id === "others") setSessionPage(1);
    notify(revoke === "others" ? "已登出其他裝置" : `已登出 ${revoke.device}`, "success");
    setRevoke(null);
  }

  function exportSettingsJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      preferences: accountActions?.preferences,
      household: savedHousehold,
      profile: savedProfile,
      members,
      calendar: calendar.saved,
      accounting: accounting.saved,
      appearance: { theme, scale, language, sidebarMode, timeFormat },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hearth-settings.json";
    link.click();
    URL.revokeObjectURL(url);
    notify("已匯出設定", "success");
  }

  const matches = findSettings(
    trimmedQuery, isAdmin, !!accountActions, !!accountActions?.details, draftAccounting.monthlyBudget > 0,
  );
  const selected = ALL_SECTIONS.find((item) => item.id === activeSection) ?? ALL_SECTIONS[0];
  const locale = language === "en" ? "en-US" : "zh-TW";
  const localTime = today && time ? new Date(`${today}T${time}:00Z`) : null;
  const otherSessionsCount = sessions.filter((item) => !item.current).length;
  const StageEl = embedded ? "div" : "main";
  const Heading = embedded || insetSidebar?.hasNavbar ? "h2" : "h1";
  const Subheading = embedded || insetSidebar?.hasNavbar ? "h3" : "h2";
  const navGroups = (
    <div className={styles.navList}>
      {NAV_GROUPS.map((group) => (
        <div key={group.id} className={styles.navGroup}>
          <span className={styles.navLabel}>
            {language === "en" ? menuEnglish[group.id] : group.label}
          </span>
          {group.items.map((item) => {
            const current = !trimmedQuery && activeSection === item.id;
            return (
              <Button
                key={item.id}
                variant={current ? "secondary" : "ghost"}
                fullWidth
                data-section={item.id}
                aria-current={current ? "page" : undefined}
                onClick={() => {
                  if (trimmedQuery) updateQuery("");
                  selectSection(item.id);
                  setNavOpen(false);
                }}
              >
                <span className={styles.navItem}>
                  <Icon name={item.icon} />
                  {language === "en" ? menuEnglish[item.id] : item.label}
                  {item.id === "household" && members.length > 1 && (
                    <span className={styles.navCount}>{members.length}</span>
                  )}
                </span>
              </Button>
            );
          })}
        </div>
      ))}
    </div>
  );

  const search = controlledQuery === undefined && (
    <SearchField
      label="搜尋設定"
      size="sm"
      value={query}
      onChange={updateQuery}
      onSubmit={() => matches[0] && openSetting(matches[0])}
    />
  );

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

  function searchResults() {
    return matches.length === 0 ? (
      <EmptyState
        icon="search"
        title="找不到符合的設定"
        message="試試較短的關鍵字，例如「密碼」。"
        action={<Button variant="outline" onClick={() => updateQuery("")}>清除搜尋</Button>}
      />
    ) : (
      <ul className={styles.results}>
        {matches.map((match, index) => {
          const section = ALL_SECTIONS.find((item) => item.id === match.section);
          return (
            <li key={`${match.section}-${match.label}`}>
              <Button
                ref={index === 0 ? firstSearchResultRef : undefined}
                variant="ghost"
                fullWidth
                onClick={() => openSetting(match)}
              >
                <span className={styles.resultItem}>
                  <span>{match.label}</span>
                  {match.label !== section?.label && <Text muted small>{section?.label}</Text>}
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
    );
  }

  function personalInfo() {
    const name = savedProfile.name.trim() || "未命名成員";
    const login = accountActions?.details;
    return (
      <>
        <div className={styles.identity}>
          <div className={styles.person}>
            <Avatar name={name} src={savedProfile.src} size="lg" />
            <div className={styles.personCopy}>
              <Heading className={styles.title} data-heading="" tabIndex={-1}>{name}</Heading>
              <Text muted small>{savedProfile.role}</Text>
            </div>
          </div>
          {editButton("profile")}
        </div>
        <dl className={styles.summary}>
          {login && (
            <div data-setting="username" tabIndex={-1}>
              <dt>用戶名</dt>
              <dd>{login.username}</dd>
            </div>
          )}
          <div data-setting="email" tabIndex={-1}>
            <dt>電子郵件</dt>
            <dd>{savedProfile.email}</dd>
          </div>
          <div>
            <dt>聯絡電話</dt>
            <dd>{savedProfile.phone || "—"}</dd>
          </div>
          {login && (
            <>
              <div className={styles.detail}><dt>年齡</dt><dd>{details.saved.age} 歲</dd></div>
              <div className={styles.detail}><dt>性別</dt><dd>{details.saved.gender}</dd></div>
            </>
          )}
          <div className={styles.note}>
            <dt>個人備註</dt>
            <dd>{savedProfile.note || "—"}</dd>
          </div>
        </dl>
      </>
    );
  }

  function profileFields() {
    const name = draftProfile.name.trim() || "未命名成員";
    const login = accountActions?.details;
    return (
      <>
        <div className={styles.person}>
          <Avatar name={name} src={draftProfile.src} size="lg" />
          <div data-setting="avatar">
            <Popover label="更換頭像" icon="edit-outline" variant="secondary" wide>
              {({ close }) => (
                <fieldset className={styles.avatarPicker} aria-label="選擇頭像樣式">
                  {AVATAR_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      aria-label={preset.label}
                      aria-pressed={(draftProfile.src ?? "") === (preset.src ?? "")}
                      onClick={() => {
                        profile.change({ src: preset.src });
                        close();
                      }}
                    >
                      <Avatar name={name} src={preset.src} size="lg" />
                    </Button>
                  ))}
                </fieldset>
              )}
            </Popover>
          </div>
        </div>
        <div className={styles.profileFields}>
          <div data-setting="name">
            <TextField
              id={`${uid}-profile-name`}
              label="顯示名稱"
              maxLength={100}
              value={draftProfile.name}
              error={profileErrors.name}
              onChange={(event) => {
                profile.change({ name: event.target.value });
                if (profileErrors.name) setProfileErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
          </div>
          <div data-setting="phone">
            <TextField
              id={`${uid}-profile-phone`}
              label="聯絡電話"
              maxLength={50}
              type="tel"
              autoComplete="tel"
              value={draftProfile.phone}
              onChange={(event) => profile.change({ phone: event.target.value })}
            />
          </div>
          {!accountActions && (
            <div data-setting="email">
              <TextField
                id={`${uid}-profile-email`}
                label="電子郵件"
                maxLength={254}
                type="email"
                value={draftProfile.email}
                error={profileErrors.email}
                onChange={(event) => {
                  profile.change({ email: event.target.value });
                  if (profileErrors.email) setProfileErrors((prev) => ({ ...prev, email: undefined }));
                }}
              />
            </div>
          )}
          {login && (
            <>
              <div data-setting="age">
                <NumberField
                  fullWidth
                  label="年齡"
                  min={1}
                  max={120}
                  step={1}
                  value={details.draft.age}
                  onChange={(age) => {
                    if (Number.isFinite(age)) details.change({ age: Math.max(1, Math.min(120, Math.round(age))) });
                  }}
                />
              </div>
              <div data-setting="gender">
                <Select
                  label="性別"
                  value={details.draft.gender}
                  options={genders.map((value) => ({ label: value, value }))}
                  onChange={(gender) => gender && details.change({ gender })}
                />
              </div>
            </>
          )}
          <div data-setting="note">
            <TextArea
              id={`${uid}-profile-note`}
              label="個人備註"
              maxLength={2000}
              rows={3}
              value={draftProfile.note}
              onChange={(event) => profile.change({ note: event.target.value })}
            />
          </div>
        </div>
      </>
    );
  }

  function appearance() {
    return (
      <>
        {accountActions && failedAppearance.length > 0 && (
          <Alert tone="danger">{failedAppearance.join("、")}未儲存，已恢復先前的選項。請再試一次。</Alert>
        )}
        {pages([
          {
            id: "",
            label: "主題與版面",
            content: (
              <div className={styles.page}>
                <div data-setting="theme">
                  <ThemeSwitch
                    preview
                    sync={false}
                    label="外觀主題"
                    value={theme}
                    onChange={(next) => {
                      if (controlledTheme === undefined) setTheme(next);
                      applyAppearance("外觀主題", () => onThemeChange?.(next));
                    }}
                  />
                </div>
                <div className={styles.pair}>
                  <div data-setting="scale">
                    <SetupRow label="顯示大小">
                      <SegmentedControl
                        fullWidth
                        label="顯示大小"
                        options={SCALE_OPTIONS}
                        value={scale}
                        onChange={(next) => {
                          if (controlledScale === undefined) setScale(next);
                          applyAppearance("顯示大小", () => onScaleChange?.(next));
                        }}
                      />
                    </SetupRow>
                  </div>
                  <div data-setting="sidebar">
                    <SetupRow label="桌面側邊欄">
                      <SegmentedControl
                        fullWidth
                        label="桌面側邊欄"
                        options={SIDEBAR_MODE_OPTIONS}
                        value={sidebarMode}
                        onChange={(next) => {
                          if (controlledSidebarMode === undefined) setMode(next);
                          if (onSidebarModeChange) applyAppearance("桌面側邊欄", () => onSidebarModeChange(next));
                          else insetSidebar?.setMode(next);
                        }}
                      />
                    </SetupRow>
                  </div>
                </div>
              </div>
            ),
          },
          {
            id: "region",
            label: "語言與時間",
            content: (
              <div className={styles.page}>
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
                <div className={styles.pair}>
                  <div data-setting="language">
                    <SetupRow label="導覽與日期語言">
                      <SegmentedControl
                        fullWidth
                        label="導覽與日期語言"
                        options={LANGUAGE_OPTIONS}
                        value={language}
                        onChange={(next) => {
                          if (controlledLanguage === undefined) setLanguage(next);
                          applyAppearance("導覽與日期語言", () => onLanguageChange?.(next));
                        }}
                      />
                    </SetupRow>
                  </div>
                  <div data-setting="timeFormat">
                    <SetupRow label="時間格式">
                      <SegmentedControl
                        fullWidth
                        label="時間格式"
                        options={TIME_FORMAT_OPTIONS}
                        value={timeFormat}
                        onChange={(next) => {
                          if (accountActions) applyAppearance("時間格式", () => accountActions.timeFormat(next));
                          else setTimeFormat(next);
                        }}
                      />
                    </SetupRow>
                  </div>
                </div>
              </div>
            ),
          },
        ])}
      </>
    );
  }

  function calendarSettings() {
    return (
      <>
        <CalendarPreferences
          today={today}
          language={language}
          timeFormat={timeFormat}
          value={draftCalendar}
          onChange={calendar.change}
        />
        {!accountActions && (
          <div className={styles.fields}>
            <div data-setting="channel">
              <Select
                label="通知管道"
                value={draftCalendar.notificationChannel}
                options={CHANNEL_OPTIONS}
                onChange={(next) => {
                  const notificationChannel = CHANNEL_OPTIONS.find((item) => item.value === next)?.value;
                  if (notificationChannel) calendar.change({ notificationChannel });
                }}
              />
            </div>
            <div data-setting="advance">
              <Slider
                label="預設提前提醒（分鐘）"
                min={0}
                max={60}
                step={5}
                value={draftCalendar.advanceMinutes}
                onChange={(advanceMinutes) => calendar.change({ advanceMinutes })}
              />
            </div>
            <div data-setting="instant">
              <Switch
                label="行程異動通知"
                checked={draftCalendar.instantChangeAlert}
                onChange={(event) => calendar.change({ instantChangeAlert: event.target.checked })}
              />
            </div>
            <div data-setting="digest">
              <Switch
                label="每週日傍晚寄送下週摘要"
                checked={draftCalendar.weeklyDigest}
                onChange={(event) => calendar.change({ weeklyDigest: event.target.checked })}
              />
            </div>
          </div>
        )}
      </>
    );
  }

  function accountingSettings() {
    const { currency, monthlyBudget, alertThreshold, monthEndReminder } = draftAccounting;
    const thresholdAmount = Math.round(monthlyBudget * alertThreshold / 100).toLocaleString("zh-TW");
    return (
      <>
        <AccountingPreferences value={draftAccounting} today={today} onChange={accounting.change} />
        {!accountActions && (
          <div className={styles.fields}>
            {monthlyBudget > 0 && (
              <div data-setting="threshold">
                <Slider
                  label="預算提醒門檻（%）"
                  min={50}
                  max={100}
                  step={5}
                  value={alertThreshold}
                  onChange={(next) => accounting.change({ alertThreshold: next })}
                />
                <Text small muted>累計支出達 {CURRENCY_PREFIX[currency]}{thresholdAmount} 時提醒。</Text>
              </div>
            )}
            <div data-setting="reminder">
              <Switch
                label="結算日提醒"
                checked={monthEndReminder}
                onChange={(event) => accounting.change({ monthEndReminder: event.target.checked })}
              />
            </div>
          </div>
        )}
      </>
    );
  }

  function security() {
    const googleError = linkError || (accountActions?.googleFailed && "綁定失敗，請確認 Google 帳號與登入信箱相同。");
    return pages([
      {
        id: "",
        label: "登入方式",
        content: (
          <div className={styles.page}>
            {accountActions && (
              <div data-setting="google" tabIndex={-1} className={styles.actionRow}>
                <div className={styles.copy}>
                  <div className={styles.inline}>
                    <strong>Google 登入</strong>
                    <Badge tone={accountActions.googleLinked ? "success" : "neutral"}>
                      {accountActions.googleLinked ? "已綁定" : "未綁定"}
                    </Badge>
                  </div>
                  {accountActions.googleLinked ? (
                    <Text muted small>{savedProfile.email}</Text>
                  ) : anyDirty || saving ? (
                    <Text muted small>請先儲存或捨棄變更，再綁定 Google。</Text>
                  ) : googleError ? (
                    <Alert tone="danger">{googleError}</Alert>
                  ) : (
                    <Text muted small>請使用 {savedProfile.email} 的 Google 帳號。</Text>
                  )}
                </div>
                {!accountActions.googleLinked && (
                  <Button variant="secondary" disabled={linking || anyDirty || saving} aria-busy={linking} onClick={linkGoogle}>
                    <GoogleMark />
                    {linking ? "連線中…" : "綁定 Google"}
                  </Button>
                )}
              </div>
            )}
            <div data-setting="password" className={styles.actionRow}>
              <div className={styles.copy}>
                <strong>登入密碼</strong>
                <Text muted small>更新密碼會登出其他裝置。</Text>
              </div>
              <Button variant="secondary" icon="key" aria-haspopup="dialog" onClick={() => setPasswordOpen(true)}>
                變更密碼
              </Button>
            </div>
            {!accountActions && (
              <div data-setting="twoFactor">
                <Switch label="兩步驟驗證" checked={twoFactor}
                  onChange={(event) => setTwoFactor(event.target.checked)} />
              </div>
            )}
          </div>
        ),
      },
      {
        id: "devices",
        label: "登入裝置",
        content: (
          <section className={styles.page} aria-labelledby={`${uid}-devices`}>
            <div className={styles.groupHeader}>
              <Subheading id={`${uid}-devices`} className={styles.groupTitle}>登入紀錄</Subheading>
              {otherSessionsCount > 0 && (
                <Button variant="secondary" tone="warning" aria-haspopup="dialog" onClick={() => setRevoke("others")}>
                  登出其他裝置
                </Button>
              )}
            </div>
            {!sessions.length && <EmptyState message="目前沒有登入紀錄。" />}
            <ul className={styles.entities}>
              {sessions.slice(firstSession, firstSession + SESSIONS_PER_PAGE).map((session) => (
                <li key={session.id} className={styles.entity}>
                  <Icon name={deviceIcon(session.device)} size="lg" />
                  <div className={styles.entityInfo}>
                    <div className={styles.inline}>
                      <strong>{session.device}</strong>
                      {session.current && <Badge tone="success">本機</Badge>}
                    </div>
                    <Text muted small>{session.location} {session.lastActive}</Text>
                  </div>
                  {!session.current && (
                    <Button
                      variant="ghost"
                      tone="warning"
                      aria-label={`登出 ${session.device}`}
                      aria-haspopup="dialog"
                      onClick={() => setRevoke(session)}
                    >登出</Button>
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
    ]);
  }

  function householdFields() {
    return (
      <>
        <div className={styles.copy}>
          <Subheading className={styles.groupTitle}>{isAdmin ? "共享空間" : "個人空間"}</Subheading>
          <Text muted small>
            {isAdmin ? "所有管理員共用名稱與時區，成員可另設個人空間。" : "名稱和時區只套用到你的帳號。"}
          </Text>
        </div>
        <div className={styles.pair}>
          <div data-setting="home">
            <TextField
              id={`${uid}-space-name`}
              label="空間名稱"
              maxLength={100}
              value={draftHousehold.name}
              error={householdError}
              onChange={(event) => {
                household.change({ name: event.target.value });
                setHouseholdError(undefined);
              }}
            />
          </div>
          <div data-setting="timezone">
            <Select
              label="空間時區"
              value={draftHousehold.timezone}
              options={TIMEZONE_OPTIONS}
              onChange={(timezone) => timezone && household.change({ timezone })}
            />
          </div>
        </div>
      </>
    );
  }

  function householdSettings() {
    return pages([
      {
        id: "",
        label: "空間設定",
        content: (
          <div className={styles.page}>
            <div className={styles.groupHeader}>
              <Subheading className={styles.groupTitle}>{isAdmin ? "共享空間" : "個人空間"}</Subheading>
              {editButton("household")}
            </div>
            <dl className={styles.summary}>
              <div><dt>空間名稱</dt><dd>{savedHousehold.name}</dd></div>
              <div><dt>空間時區</dt><dd>{settingValue("timezone", savedHousehold.timezone)}</dd></div>
            </dl>
            <div data-setting="export" className={styles.actionRow}>
              <div className={styles.copy}>
                <strong>匯出設定</strong>
                <Text muted small>
                  匯出已儲存的個人資料、偏好、空間設定與可見的成員名單，不含行程和收支。
                </Text>
              </div>
              <Button variant="secondary" icon="download" disabled={saving || applying > 0} onClick={exportSettingsJson}>
                匯出 JSON
              </Button>
            </div>
          </div>
        ),
      },
      {
        id: "members",
        label: isAdmin ? "成員管理" : "成員名單",
        content: (
          <div className={styles.page}>
            {isAdmin && accountActions && accountActions.applications.length > 0 && (
              <section className={styles.group} aria-labelledby={`${uid}-applications`}>
                <Subheading id={`${uid}-applications`} className={styles.groupTitle}>待審核</Subheading>
                <ul className={styles.entities}>
                  {accountActions.applications.map((row) => (
                    <ApplicationReview key={row.id} {...row} review={accountActions.review} notify={notify} />
                  ))}
                </ul>
              </section>
            )}
            <section className={styles.group} aria-labelledby={`${uid}-members`}>
              <div className={styles.groupHeader}>
                <Subheading id={`${uid}-members`} className={styles.groupTitle}>{members.length} 位成員</Subheading>
                {isAdmin && (
                  <div data-setting="add">
                    <Button icon="add" aria-haspopup="dialog" onClick={openMember}>
                      新增成員
                    </Button>
                  </div>
                )}
              </div>
              {!members.length && <EmptyState message="目前沒有成員。" />}
              <ul className={styles.entities}>
                {members.map((member) => {
                  const isSelf = member.id === savedProfile.id;
                  return (
                    <li key={member.id} className={styles.entity}>
                      <Avatar name={member.name} src={member.src} size="lg" />
                      <div className={styles.entityInfo}>
                        <div className={styles.inline}>
                          <strong>{member.name}</strong>
                          <Text small muted>{member.role}</Text>
                          {isSelf && <Badge tone="info">目前帳號</Badge>}
                        </div>
                        {member.email && <Text muted small>{member.email}</Text>}
                        {member.note && <Text small>{member.note}</Text>}
                      </div>
                      {isAdmin && !isSelf && member.role !== "管理員" && (
                        <IconButton
                          icon="delete-outline"
                          tone="danger"
                          label={`移除 ${member.name}`}
                          aria-haspopup="dialog"
                          onClick={() => setRemovingMember(member)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        ),
      },
    ]);
  }

  function content() {
    if (trimmedQuery) return searchResults();
    switch (activeSection) {
      case "profile": return personalInfo();
      case "appearance": return appearance();
      case "calendar": return (
        <dl className={styles.summary}>
          <div><dt>每週起始日</dt><dd>{settingValue("weekStart", calendar.saved.weekStart)}</dd></div>
          <div><dt>顯示週末</dt><dd>{settingValue("showWeekends", calendar.saved.showWeekends)}</dd></div>
          <div><dt>時間格密度</dt><dd>{settingValue("density", calendar.saved.density)}</dd></div>
          <div>
            <dt>顯示時間區間</dt>
            <dd>{settingValue("startHour", calendar.saved.startHour)} – {settingValue("endHour", calendar.saved.endHour)}</dd>
          </div>
        </dl>
      );
      case "accounting": {
        const { currency, monthlyBudget, settlementDay } = accounting.saved;
        return (
          <dl className={styles.summary}>
            <div><dt>主要幣別</dt><dd>{CURRENCY_OPTIONS.find((option) => option.value === currency)?.label}</dd></div>
            <div><dt>每月結算日</dt><dd>每月 {settlementDay} 日</dd></div>
            <div><dt>每月個人預算</dt><dd>{monthlyBudget ? CURRENCY_PREFIX[currency] + monthlyBudget.toLocaleString("zh-TW") : "不限額"}</dd></div>
          </dl>
        );
      }
      case "security": return security();
      case "household": return householdSettings();
    }
  }

  const mobileTitle = trimmedQuery ? "搜尋結果" : language === "en" ? menuEnglish[activeSection] : selected.label;
  const compact = !trimmedQuery && (activeSection === "profile" || activeSection === "accounting" || activeSection === "calendar");
  const fields = { profile: profileFields, household: householdFields, calendar: calendarSettings, accounting: accountingSettings };
  return (
    <div
      className={styles.workspace}
      data-in-shell={inShell || undefined}
      data-embedded={embedded || undefined}
      data-scale-preview={embedded ? scale : undefined}
      data-theme-preview={!inShell ? theme : undefined}
    >
      <StageEl
        id={embedded ? undefined : insetSidebar?.mainId}
        tabIndex={embedded ? undefined : -1}
        className={styles.panel}
        style={{ "--settings-width": `${rail.width}px` } as CSSProperties}
        aria-label="設定工作區"
      >
        <aside className={styles.rail} aria-label="設定分類">
          {rail.handle}
          <div className={styles.railScroll}>
            {search}
            {navGroups}
          </div>
        </aside>
        <nav className={styles.mobileNav} aria-label="設定分類">
          <Button
            icon={search ? undefined : selected.icon}
            variant="ghost"
            trailingIcon="unfold-more"
            aria-haspopup="dialog"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
          >
            {mobileTitle}
          </Button>
          {search && <div className={styles.mobileSearch}>{search}</div>}
        </nav>

        <div className={styles.body} data-compact={compact || undefined}>
          <div ref={scrollRef} className={styles.scrollArea}>
            <div className={styles.content} key={activeSection}>
              {trimmedQuery ? (
                <Heading data-heading="" tabIndex={-1} className={styles.title}>
                  搜尋「{query.trim()}」
                </Heading>
              ) : activeSection !== "profile" && (
                <div className={styles.sectionHeader}>
                  <Heading data-heading="" tabIndex={-1} className={styles.sectionTitle}>
                    {selected.label}
                  </Heading>
                  {(activeSection === "calendar" || activeSection === "accounting") && editButton(activeSection)}
                  {activeSection === "appearance" && accountActions && (
                    <div role="status">
                      <Text muted small>{applying ? "正在儲存外觀…" : "外觀變更會自動儲存。"}</Text>
                    </div>
                  )}
                </div>
              )}
              {content()}
            </div>
          </div>

        </div>
      </StageEl>

      {editing && (
        <Dialog
          title={`編輯${editors[editing].label}`}
          open
          pending={saving}
          onClose={requestClose}
          footer={
            <section className={styles.saveBar} aria-label="未儲存變更操作列">
              {saveError && <div className={styles.saveError} role="alert">{saveError}</div>}
              {!saveError && !!conflicts.length && (
                <span className={styles.saveScope} data-conflict>其他分頁也修改了相同欄位。</span>
              )}
              {!saveError && !conflicts.length && scopes.includes("、") && (
                <span className={styles.saveScope}>將一併儲存{scopes}</span>
              )}
              <div className={styles.saveInner}>
                <DropdownMenu
                  size="sm"
                  label="其他設定"
                  items={Object.entries(editors).filter(([id]) => id !== editing)
                    .map(([value, { label }]) => ({ value, label, disabled: saving }))}
                  onAction={(value) => edit(value as Editor)}
                />
                <div className={styles.saveActions}>
                  <FormActions
                    pending={saving}
                    disabled={!anyDirty}
                    tone={conflicts.length ? "warning" : "info"}
                    onCancel={requestClose}
                    form={`${uid}-settings`}
                    submitLabel={conflicts.length ? "核對變更" : "儲存變更"}
                  />
                </div>
              </div>
            </section>
          }
        >
          <Form id={`${uid}-settings`} label={`編輯${editors[editing].label}`} onSubmit={(event) => {
            event.preventDefault();
            saveAllChanges();
          }}>
            <div className={styles.content} ref={editorRef} key={editing} inert={saving}>
              {groups[editing].some((item) => item.resumed) && <Text small muted>已載入設定草稿</Text>}
              {fields[editing]()}
            </div>
          </Form>
        </Dialog>
      )}
      {exit.dialog}
      {memberExit.dialog}
      {passwordExit.dialog}

      <Drawer title="設定分類" side="left" open={navOpen} onClose={() => setNavOpen(false)}>
        {navGroups}
      </Drawer>

      <Dialog
        title="核對變更"
        open={reviewChanges && !!conflicts.length}
        onClose={() => setReviewChanges(false)}
      >
        <div className={styles.group}>
          <Text>其他分頁也修改了這些欄位。選擇要保留的值，再儲存變更。</Text>
          {conflicts.map(({ label, before, after }) => (
            <div key={label} className={styles.copy}>
              <strong>{label}</strong>
              <Text muted small>最新值　{before}</Text>
              <Text>我的修改　{after}</Text>
            </div>
          ))}
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => resolveConflicts(true)}>採用最新值</Button>
            <Button tone="warning" onClick={() => resolveConflicts(false)}>保留我的修改</Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        title={revoke === "others" ? "登出其他裝置" : "登出裝置"}
        message={revoke === "others"
          ? `將登出其他 ${otherSessionsCount} 個登入階段，本機會保持登入。`
          : `將登出「${revoke?.device}」上的這次登入，本機和其他裝置不受影響。`}
        tone="warning"
        confirmLabel="確認登出"
        open={!!revoke}
        onClose={() => setRevoke(null)}
        onConfirm={signOut}
      />

      <Dialog title="變更登入密碼" open={passwordOpen} pending={passwordPending} onClose={requestPasswordClose}>
        <Form label="變更登入密碼" onSubmit={handlePasswordSubmit}>
          <div className={styles.fields}>
            <div className={styles.person}>
              <Avatar name={savedProfile.name} src={savedProfile.src} size="lg" />
              <div className={styles.personCopy}>
                <strong>{savedProfile.name}</strong>
                <Text muted small>{savedProfile.email}</Text>
              </div>
            </div>
            <TextField
              id={`${uid}-current-pw`}
              label="目前密碼"
              type="password"
              revealable
              autoComplete="current-password"
              value={currentPassword}
              error={passwordErrors.current}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setPasswordFailed("");
                if (passwordErrors.current || passwordErrors.next) {
                  setPasswordErrors((prev) => ({ ...prev, current: undefined, next: undefined }));
                }
              }}
            />
            <TextField
              id={`${uid}-new-pw`}
              label="新密碼"
              type="password"
              revealable
              aria-describedby={`${uid}-password-rules`}
              autoComplete="new-password"
              value={newPassword}
              valid={evaluatePassword(newPassword).valid && newPassword !== currentPassword}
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
              revealable
              autoComplete="new-password"
              value={confirmPassword}
              valid={
                evaluatePassword(newPassword).valid &&
                confirmPassword.length > 0 &&
                confirmPassword === newPassword
              }
              error={
                confirmPassword.length > 0 && confirmPassword !== newPassword
                  ? "兩次密碼輸入不一致。"
                  : passwordErrors.confirm
              }
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (passwordErrors.confirm) {
                  setPasswordErrors((prev) => ({ ...prev, confirm: undefined }));
                }
              }}
            />
            <div>
              <PasswordStrength
                id={`${uid}-password-rules`}
                value={newPassword}
                compact
              />
            </div>
            {passwordFailed && (
              <Alert tone="danger">{passwordFailed}</Alert>
            )}
            <FormActions
              onCancel={requestPasswordClose}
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
        onClose={requestMemberClose}
      >
        <Form label="新增成員" onSubmit={handleAddMemberSubmit}>
          <div className={styles.fields}>
            {addMemberOpen && memberStore.read() && <Text small muted>已載入成員草稿</Text>}
            <TextField
              id={`${uid}-addMember-name`}
              label="成員名稱"
              maxLength={100}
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
                  revealable
                  value={initialPassword}
                  valid={evaluatePassword(initialPassword).valid}
                  aria-describedby={`${uid}-initial-rules`}
                  error={
                    initialPassword && !evaluatePassword(initialPassword).valid
                      ? passwordError(initialPassword)
                      : undefined
                  }
                  onChange={(event) => setInitialPassword(event.target.value)}
                />
                <div>
                  <PasswordStrength id={`${uid}-initial-rules`} value={initialPassword} compact />
                </div>
              </>
            )}
            {addMemberFailed && (
              <Alert tone="danger">{addMemberFailed}</Alert>
            )}
            <FormActions
              onCancel={requestMemberClose}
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
        message={`移除「${removingMember?.name}」後，對方將無法登入，所有裝置也會登出。`}
        confirmLabel="確認移除"
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        onConfirm={confirmRemoveMember}
      />

      {!onNotify && toast}
    </div>
  );
}
