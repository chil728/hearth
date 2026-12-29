"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Badge,
  BrandMark,
  Button,
  Card,
  ChoiceList,
  Form,
  GoogleMark,
  NumberField,
  PasswordStrength,
  SegmentedControl,
  Select,
  SetupWizard,
  Stack,
  Switch,
  Text,
  TextField,
  type Theme,
  ThemeSwitch,
  WheelPicker,
} from "@/components/ui";
import { evaluatePassword, genders, passwordError, username as usernameSchema } from "@/account-fields";
import type { PreferencePatch } from "@/preferences";
import { rememberAppearance } from "../appearance";
import { startGoogle } from "../google";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "../settings/data";

type StepId =
  | "password"
  | "username"
  | "age"
  | "gender"
  | "google"
  | "appearance"
  | "calendar"
  | "accounting";

type SetupDraft = {
  username: string;
  age: number;
  gender: string;
  theme: Theme;
  scale: "sm" | "md" | "lg";
  language: "zh-Hant" | "en";
  timeFormat: "24h" | "12h";
  mode: "expanded" | "icon" | "hidden";
  weekStart: "sun" | "mon";
  showWeekends: boolean;
  density: "compact" | "comfortable";
  startHour: number;
  endHour: number;
  currency: "TWD" | "USD" | "JPY" | "HKD";
  settlementDay: number;
  monthlyBudget: number;
};

const SCALE_OPTIONS = [
  { value: "sm", label: "較小" },
  { value: "md", label: "標準" },
  { value: "lg", label: "較大" },
] as const;

const LANGUAGE_OPTIONS = [
  { value: "zh-Hant", label: "繁體中文" },
  { value: "en", label: "English" },
] as const;

const TIME_FORMAT_OPTIONS = [
  { value: "24h", label: "24 小時制" },
  { value: "12h", label: "12 小時制" },
] as const;

const SIDEBAR_MODE_OPTIONS = [
  { value: "expanded", label: "展開" },
  { value: "icon", label: "圖示" },
  { value: "hidden", label: "隱藏" },
] as const;

const WEEK_START_OPTIONS = [
  { value: "sun", label: "週日" },
  { value: "mon", label: "週一" },
] as const;

const DENSITY_OPTIONS = [
  { value: "compact", label: "精簡" },
  { value: "comfortable", label: "標準" },
] as const;

const START_HOURS = [0, 5, 6, 7, 8, 9, 10].map((h) => ({
  value: String(h),
  label: `${String(h).padStart(2, "0")}:00`,
}));

const END_HOURS = [17, 18, 19, 20, 21, 22, 23].map((h) => ({
  value: String(h),
  label: `${String(h).padStart(2, "0")}:00`,
}));

const CURRENCY_OPTIONS = [
  { value: "TWD", label: "新台幣（TWD）" },
  { value: "USD", label: "美元（USD）" },
  { value: "JPY", label: "日圓（JPY）" },
  { value: "HKD", label: "港幣（HKD）" },
] as const;

const GENDER_META: Record<(typeof genders)[number], string> = {
  女性: "僅供個人帳號資料記錄，其他成員無法查看。",
  男性: "僅供個人帳號資料記錄，其他成員無法查看。",
  其他: "僅供個人帳號資料記錄，其他成員無法查看。",
  不透露: "略過填寫性別資訊。",
};

function draftKey(userId: string) {
  return `hearth:setup:${userId}`;
}

function readDraft(userId: string): Partial<SetupDraft> {
  try {
    const raw = sessionStorage.getItem(draftKey(userId));
    return raw ? (JSON.parse(raw) as Partial<SetupDraft>) : {};
  } catch {
    return {};
  }
}

function writeDraft(userId: string, draft: SetupDraft) {
  try {
    sessionStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    // Storage may be disabled in private contexts.
  }
}

function clearDraft(userId: string) {
  try {
    sessionStorage.removeItem(draftKey(userId));
  } catch {
    // Ignore storage errors.
  }
}

export function SetupFlow({
  userId,
  email,
  mustChangePassword,
  hasDetails,
  previewMode = false,
  initialUsername,
  initialAge,
  initialGender,
  googleLinked,
  googleAvailable,
  initialStep,
  googleStatus,
  initialTheme,
  initialPreferences,
}: {
  userId: string;
  email: string;
  mustChangePassword: boolean;
  hasDetails: boolean;
  previewMode?: boolean;
  initialUsername?: string;
  initialAge?: number;
  initialGender?: string;
  googleLinked: boolean;
  googleAvailable: boolean;
  initialStep?: string;
  googleStatus?: "linked" | "failed";
  initialTheme: Theme;
  initialPreferences?: PreferencePatch;
}) {
  const steps = useMemo<readonly StepId[]>(() => {
    if (previewMode) {
      return ["password", "username", "age", "gender", "google", "appearance", "calendar", "accounting"];
    }
    const list: StepId[] = [];
    if (mustChangePassword) list.push("password");
    if (!hasDetails) {
      list.push("username", "age", "gender", "google", "appearance", "calendar", "accounting");
    }
    return list;
  }, [previewMode, mustChangePassword, hasDetails]);

  const [stepIndex, setStepIndex] = useState(() => {
    if (initialStep && (!mustChangePassword || previewMode)) {
      const target = steps.indexOf(initialStep as StepId);
      if (target >= 0) return target;
    }
    return 0;
  });

  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];
  const [passwordDone, setPasswordDone] = useState(!mustChangePassword);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  const [draft, setDraft] = useState<SetupDraft>(() => ({
    username: initialUsername ?? "",
    age: initialAge ?? 25,
    gender: initialGender ?? "",
    theme: initialPreferences?.theme ?? initialTheme,
    scale: initialPreferences?.scale ?? "md",
    language: initialPreferences?.language ?? "zh-Hant",
    timeFormat: initialPreferences?.timeFormat ?? "24h",
    mode: initialPreferences?.mode ?? "expanded",
    weekStart: initialPreferences?.calendar?.weekStart ?? initialSettingsCalendarPrefs.weekStart,
    showWeekends:
      initialPreferences?.calendar?.showWeekends ?? initialSettingsCalendarPrefs.showWeekends,
    density: initialPreferences?.calendar?.density ?? initialSettingsCalendarPrefs.density,
    startHour: initialPreferences?.calendar?.startHour ?? initialSettingsCalendarPrefs.startHour,
    endHour: initialPreferences?.calendar?.endHour ?? initialSettingsCalendarPrefs.endHour,
    currency:
      initialPreferences?.accounting?.currency ?? initialSettingsAccountingPrefs.currency,
    settlementDay:
      initialPreferences?.accounting?.settlementDay ?? initialSettingsAccountingPrefs.settlementDay,
    monthlyBudget:
      initialPreferences?.accounting?.monthlyBudget ?? initialSettingsAccountingPrefs.monthlyBudget,
  }));

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmInputRef = useRef<HTMLInputElement>(null);
  const usernameInputRef = useRef<HTMLInputElement>(null);

  // Restore non-sensitive fields after returning from Google OAuth redirect.
  useEffect(() => {
    if (previewMode) return;
    const saved = readDraft(userId);
    if (Object.keys(saved).length > 0) {
      setDraft((prev) => ({ ...prev, ...saved }));
    }
  }, [userId, previewMode]);

  useEffect(() => {
    if (!hasDetails && !previewMode) writeDraft(userId, draft);
  }, [userId, draft, hasDetails, previewMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (draft.scale === "md") delete root.dataset.scale;
    else root.dataset.scale = draft.scale;
    return () => {
      delete root.dataset.scale;
    };
  }, [draft.scale]);

  const passwordEval = evaluatePassword(password);
  const canGoBack =
    stepIndex > 0 && (previewMode || !(steps[stepIndex - 1] === "password" && passwordDone));

  function goNext() {
    setError("");
    setFieldError("");
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  }

  function goBack() {
    if (!canGoBack) return;
    setError("");
    setFieldError("");
    setStepIndex((prev) => Math.max(0, prev - 1));
  }

  async function submitPassword() {
    if (previewMode) {
      goNext();
      return;
    }
    if (busy) return;
    const pwErr = passwordError(password);
    if (pwErr) {
      setFieldError(pwErr);
      passwordInputRef.current?.focus();
      return;
    }
    if (confirmPassword !== password) {
      setFieldError("兩次輸入的密碼不一致。");
      confirmInputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    setFieldError("");
    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Hearth-User": userId,
        },
        body: JSON.stringify({ type: "password", password }),
      });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "無法更新密碼，請稍後再試。");
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setPasswordDone(true);
      if (hasDetails) {
        clearDraft(userId);
        window.location.replace("/");
        return;
      }
      goNext();
    } catch {
      setError("無法連線，請稍後再試。");
    } finally {
      setBusy(false);
    }
  }

  async function submitAll() {
    if (previewMode) {
      window.location.replace("/");
      return;
    }
    if (busy) return;
    if (!usernameSchema.safeParse(draft.username).success) {
      const idx = steps.indexOf("username");
      if (idx >= 0) setStepIndex(idx);
      setFieldError("用戶名限 3 至 24 個字，可用文字、數字、底線或連字號。");
      requestAnimationFrame(() => usernameInputRef.current?.focus());
      return;
    }
    if (!draft.gender) {
      const idx = steps.indexOf("gender");
      if (idx >= 0) setStepIndex(idx);
      setFieldError("請選擇一個選項。");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Hearth-User": userId,
        },
        body: JSON.stringify({
          type: "details",
          username: draft.username,
          age: draft.age,
          gender: draft.gender,
          preferences: {
            theme: draft.theme,
            scale: draft.scale,
            language: draft.language,
            timeFormat: draft.timeFormat,
            mode: draft.mode,
            calendar: {
              ...initialSettingsCalendarPrefs,
              ...(initialPreferences?.calendar ?? {}),
              weekStart: draft.weekStart,
              showWeekends: draft.showWeekends,
              density: draft.density,
              startHour: draft.startHour,
              endHour: draft.endHour,
            },
            accounting: {
              ...initialSettingsAccountingPrefs,
              ...(initialPreferences?.accounting ?? {}),
              currency: draft.currency,
              settlementDay: draft.settlementDay,
              monthlyBudget: draft.monthlyBudget,
            },
          },
        }),
      });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409 && String(data.error).includes("用戶名")) {
          const idx = steps.indexOf("username");
          if (idx >= 0) setStepIndex(idx);
          requestAnimationFrame(() => {
            setFieldError(data.error);
            usernameInputRef.current?.focus();
          });
          return;
        }
        setError(data.error || "無法儲存設定，請稍後再試。");
        return;
      }
      rememberAppearance(draft.theme, draft.scale);
      clearDraft(userId);
      window.location.replace("/");
    } catch {
      setError("無法連線，請稍後再試。");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    clearDraft(userId);
    const res = await fetch("/api/session", { method: "DELETE" });
    if (res.ok) window.location.replace("/login");
  }

  async function handleGoogleLink() {
    if (googleBusy) return;
    setError("");
    setGoogleBusy(true);
    try {
      writeDraft(userId, draft);
      await startGoogle(true, "setup");
    } catch (err) {
      setError(err instanceof Error ? err.message : "無法連線至 Google，請稍後再試。");
      setGoogleBusy(false);
    }
  }

  function handleContinue() {
    if (previewMode) {
      if (currentStep === "accounting") {
        window.location.replace("/");
        return;
      }
      goNext();
      return;
    }
    if (currentStep === "password") {
      void submitPassword();
      return;
    }
    if (currentStep === "username") {
      if (!usernameSchema.safeParse(draft.username).success) {
        setFieldError("用戶名限 3 至 24 個字，可用文字、數字、底線或連字號。");
        usernameInputRef.current?.focus();
        return;
      }
      goNext();
      return;
    }
    if (currentStep === "gender") {
      if (!draft.gender) {
        setFieldError("請選擇一個選項。");
        return;
      }
      goNext();
      return;
    }
    if (currentStep === "accounting") {
      void submitAll();
      return;
    }
    goNext();
  }

  const meta: Record<StepId, { title: string; description: string; wide?: boolean }> = {
    password: {
      title: "設定新密碼",
      description: hasDetails
        ? "你的帳號需要重設密碼，完成後即可回到總覽。"
        : "首次登入請先將初始密碼改為只有你知道的新密碼。",
    },
    username: {
      title: "建立你的用戶名",
      description: "3 至 24 個字，可用文字、數字、底線或連字號，不分大小寫，設定後可用來登入。",
    },
    age: {
      title: "你的年齡是？",
      description: "僅供個人帳號記錄，其他成員無法查看。",
    },
    gender: {
      title: "你的性別是？",
      description: "選擇後只會顯示在你的個人資料中，也可選擇不透露。",
    },
    google: {
      title: "綁定 Google 帳號",
      description: "綁定後可直接使用 Google 快速登入。也可以之後再到帳號安全設定。",
    },
    appearance: {
      title: "外觀與介面",
      description: "調整主題、顯示大小與時間格式，設定會立即套用。",
      wide: true,
    },
    calendar: {
      title: "行事曆偏好",
      description: "決定週曆起始日、顯示密度與常用時間範圍。",
      wide: true,
    },
    accounting: {
      title: "記帳偏好",
      description: "設定預設幣別、結算日與每月個人預算，進入後仍可隨時修改。",
      wide: true,
    },
  };

  const stepMeta = meta[currentStep];
  const isOptional =
    previewMode || ["google", "appearance", "calendar", "accounting"].includes(currentStep);
  const isLast = stepIndex === steps.length - 1;
  const primaryLabel = busy
    ? "處理中"
    : previewMode
      ? isLast
        ? "返回總覽"
        : "下一步"
      : currentStep === "password"
        ? hasDetails
          ? "更新密碼並進入總覽"
          : "設定密碼並繼續"
        : isLast
          ? "完成並進入總覽"
          : "繼續";

  const footer = (
    <Stack gap={12} fullWidth>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button
        type={!previewMode && (currentStep === "password" || currentStep === "username") ? "submit" : "button"}
        form={!previewMode && (currentStep === "password" || currentStep === "username") ? `setup-${currentStep}` : undefined}
        size="lg"
        fullWidth
        disabled={
          busy ||
          (!previewMode &&
            currentStep === "password" &&
            (!passwordEval.valid || confirmPassword !== password)) ||
          (!previewMode && currentStep === "gender" && !draft.gender)
        }
        onClick={
          !previewMode && (currentStep === "password" || currentStep === "username")
            ? undefined
            : handleContinue
        }
      >
        {primaryLabel}
      </Button>
      {!previewMode && isOptional && !isLast && (
        <Button type="button" variant="ghost" fullWidth disabled={busy || googleBusy} onClick={goNext}>
          略過此步驟
        </Button>
      )}
      {!previewMode && isOptional && isLast && (
        <Button type="button" variant="ghost" fullWidth disabled={busy} onClick={() => void submitAll()}>
          使用預設值並完成
        </Button>
      )}
      {previewMode && (
        <Button type="button" variant="ghost" fullWidth onClick={() => window.location.replace("/")}>
          離開檢視
        </Button>
      )}
    </Stack>
  );

  return (
    <SetupWizard
      stepIndex={stepIndex}
      totalSteps={steps.length}
      title={stepMeta.title}
      description={stepMeta.description}
      wide={stepMeta.wide}
      onBack={canGoBack ? goBack : undefined}
      headerLeft={<BrandMark size="sm" label="Hearth" />}
      headerRight={
        <Stack direction="row" gap={8}>
          {previewMode && <Badge size="sm" tone="info">管理員檢視</Badge>}
          <Button variant="ghost" size="sm" disabled={busy || googleBusy} onClick={handleLogout}>
            登出
          </Button>
        </Stack>
      }
      footer={footer}
    >
      {currentStep === "password" && (
        <Form
          id="setup-password"
          label="設定新密碼"
          onSubmit={(event) => {
            event.preventDefault();
            handleContinue();
          }}
        >
          <Stack gap={16} fullWidth>
            <TextField
              ref={passwordInputRef}
              label="新密碼"
              type="password"
              size="lg"
              revealable
              autoComplete="new-password"
              maxLength={256}
              value={password}
              error={fieldError && !passwordEval.valid ? fieldError : undefined}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldError) setFieldError("");
                if (error) setError("");
              }}
            />
            <TextField
              ref={confirmInputRef}
              label="確認新密碼"
              type="password"
              size="lg"
              revealable
              autoComplete="new-password"
              maxLength={256}
              value={confirmPassword}
              error={fieldError && passwordEval.valid ? fieldError : undefined}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (fieldError) setFieldError("");
                if (error) setError("");
              }}
            />
            <PasswordStrength value={password} confirmValue={confirmPassword} showConfirm />
          </Stack>
        </Form>
      )}

      {currentStep === "username" && (
        <Form
          id="setup-username"
          label="建立用戶名"
          onSubmit={(event) => {
            event.preventDefault();
            handleContinue();
          }}
        >
          <Stack gap={12} fullWidth>
            <TextField
              ref={usernameInputRef}
              label="用戶名"
              size="lg"
              autoComplete="username"
              autoCapitalize="none"
              maxLength={24}
              value={draft.username}
              error={fieldError || undefined}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, username: event.target.value }));
                if (fieldError) setFieldError("");
                if (error) setError("");
              }}
            />
            {draft.username && usernameSchema.safeParse(draft.username).success && (
              <Text small muted>
                將儲存為：{draft.username.trim().normalize("NFKC").toLowerCase()}
              </Text>
            )}
          </Stack>
        </Form>
      )}

      {currentStep === "age" && (
        <WheelPicker
          label="年齡"
          value={draft.age}
          min={1}
          max={120}
          unit="歲"
          onChange={(age) => setDraft((prev) => ({ ...prev, age }))}
        />
      )}

      {currentStep === "gender" && (
        <ChoiceList
          label="性別"
          value={draft.gender}
          error={fieldError || undefined}
          options={genders.map((value) => ({
            value,
            label: value,
            description: GENDER_META[value],
          }))}
          onChange={(gender) => {
            setDraft((prev) => ({ ...prev, gender }));
            if (fieldError) setFieldError("");
          }}
        />
      )}

      {currentStep === "google" && (
        <Stack gap={16} fullWidth>
          <Card>
            <Stack gap={12} fullWidth>
              <Stack direction="row" gap={12}>
                <GoogleMark />
                <Text>{email}</Text>
                <Badge size="sm" tone={googleLinked ? "success" : "neutral"}>
                  {googleLinked ? "已綁定" : "未綁定"}
                </Badge>
              </Stack>
              <Text muted small>
                {googleLinked
                  ? "此帳號已綁定 Google，之後可直接以 Google 登入。"
                  : googleAvailable
                    ? "請選擇與上方登入信箱相同的 Google 帳號進行綁定。"
                    : "目前尚未啟用 Google 登入服務，可直接略過此步驟。"}
              </Text>
              {!googleLinked && googleAvailable && (
                <Button
                  variant="outline"
                  size="lg"
                  fullWidth
                  disabled={googleBusy}
                  onClick={handleGoogleLink}
                >
                  <GoogleMark />
                  {googleBusy ? "正在前往 Google" : "綁定 Google 帳號"}
                </Button>
              )}
            </Stack>
          </Card>
          {googleStatus === "linked" && <Alert tone="success">已成功綁定 Google 帳號。</Alert>}
          {googleStatus === "failed" && (
            <Alert tone="danger">綁定失敗，請確認所選的 Google 帳號與登入信箱相同。</Alert>
          )}
        </Stack>
      )}

      {currentStep === "appearance" && (
        <Stack gap={24} fullWidth>
          <ThemeSwitch
            preview
            label="外觀主題"
            value={draft.theme}
            sync
            onChange={(theme) => {
              setDraft((prev) => ({ ...prev, theme }));
              rememberAppearance(theme, draft.scale);
            }}
          />
          <Stack gap={16} fullWidth>
            <SegmentedControl
              fullWidth
              label="顯示大小"
              options={SCALE_OPTIONS}
              value={draft.scale}
              onChange={(scale) => {
                setDraft((prev) => ({ ...prev, scale }));
                rememberAppearance(draft.theme, scale);
              }}
            />
            <SegmentedControl
              fullWidth
              label="導覽與日期語言"
              options={LANGUAGE_OPTIONS}
              value={draft.language}
              onChange={(language) => setDraft((prev) => ({ ...prev, language }))}
            />
            <SegmentedControl
              fullWidth
              label="時間格式"
              options={TIME_FORMAT_OPTIONS}
              value={draft.timeFormat}
              onChange={(timeFormat) => setDraft((prev) => ({ ...prev, timeFormat }))}
            />
            <SegmentedControl
              fullWidth
              label="桌面側邊欄"
              options={SIDEBAR_MODE_OPTIONS}
              value={draft.mode}
              onChange={(mode) => setDraft((prev) => ({ ...prev, mode }))}
            />
          </Stack>
        </Stack>
      )}

      {currentStep === "calendar" && (
        <Stack gap={16} fullWidth>
          <SegmentedControl
            fullWidth
            label="每週起始日"
            options={WEEK_START_OPTIONS}
            value={draft.weekStart}
            onChange={(weekStart) => setDraft((prev) => ({ ...prev, weekStart }))}
          />
          <SegmentedControl
            fullWidth
            label="時間格密度"
            options={DENSITY_OPTIONS}
            value={draft.density}
            onChange={(density) => setDraft((prev) => ({ ...prev, density }))}
          />
          <Switch
            label="顯示週末"
            checked={draft.showWeekends}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, showWeekends: event.target.checked }))
            }
          />
          <Select
            label="開始時間"
            size="lg"
            value={String(draft.startHour)}
            options={START_HOURS}
            onChange={(value) => {
              if (!value) return;
              const startHour = Number(value);
              setDraft((prev) => ({
                ...prev,
                startHour,
                endHour: prev.endHour <= startHour ? Math.min(23, startHour + 1) : prev.endHour,
              }));
            }}
          />
          <Select
            label="結束時間"
            size="lg"
            value={String(draft.endHour)}
            options={END_HOURS}
            onChange={(value) => {
              if (!value) return;
              const endHour = Number(value);
              setDraft((prev) => ({
                ...prev,
                endHour,
                startHour: prev.startHour >= endHour ? Math.max(0, endHour - 1) : prev.startHour,
              }));
            }}
          />
        </Stack>
      )}

      {currentStep === "accounting" && (
        <Stack gap={16} fullWidth>
          <Select
            label="主要幣別"
            size="lg"
            value={draft.currency}
            options={CURRENCY_OPTIONS}
            onChange={(value) => {
              if (value) {
                setDraft((prev) => ({
                  ...prev,
                  currency: value as SetupDraft["currency"],
                }));
              }
            }}
          />
          <NumberField
            label="每月結算日（1 至 28 日）"
            size="lg"
            fullWidth
            min={1}
            max={28}
            step={1}
            value={draft.settlementDay}
            onChange={(value) => {
              if (Number.isFinite(value)) {
                setDraft((prev) => ({
                  ...prev,
                  settlementDay: Math.max(1, Math.min(28, Math.round(value))),
                }));
              }
            }}
          />
          <NumberField
            label="每月個人預算（0 為不設上限）"
            size="lg"
            fullWidth
            min={0}
            max={500000}
            step={1000}
            value={draft.monthlyBudget}
            onChange={(value) => {
              if (Number.isFinite(value)) {
                setDraft((prev) => ({
                  ...prev,
                  monthlyBudget: Math.max(0, Math.round(value)),
                }));
              }
            }}
          />
        </Stack>
      )}
    </SetupWizard>
  );
}
