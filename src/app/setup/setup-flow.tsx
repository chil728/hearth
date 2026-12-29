"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  BrandMark,
  Button,
  ChoiceList,
  Form,
  GoogleMark,
  NumberField,
  PasswordStrength,
  SegmentedControl,
  Select,
  SetupBudgetPreview,
  SetupGoogleBlock,
  SetupRow,
  SetupRowList,
  SetupTimePair,
  SetupUsernameChecks,
  SetupWeekPreview,
  SetupWizard,
  Stack,
  Switch,
  Text,
  TextField,
  WheelPicker,
} from "@/components/ui";
import {
  evaluatePassword,
  genders,
  passwordError,
  username as usernameSchema,
} from "@/account-fields";
import type { PreferencePatch } from "@/preferences";
import { startGoogle } from "../google";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "../settings/data";

type StepId = "password" | "username" | "age" | "gender" | "google" | "calendar" | "accounting";

type SetupDraft = {
  username: string;
  age: number;
  gender: string;
  weekStart: "sun" | "mon";
  showWeekends: boolean;
  density: "compact" | "comfortable";
  startHour: number;
  endHour: number;
  currency: "TWD" | "USD" | "JPY" | "HKD";
  settlementDay: number;
  monthlyBudget: number;
};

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
  initialPreferences?: PreferencePatch;
}) {
  const steps = useMemo<readonly StepId[]>(() => {
    if (previewMode) {
      return ["password", "username", "age", "gender", "google", "calendar", "accounting"];
    }
    const list: StepId[] = [];
    if (mustChangePassword) list.push("password");
    if (!hasDetails) {
      list.push("username", "age", "gender", "google", "calendar", "accounting");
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
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [today, setToday] = useState("2026-12-30");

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

  useEffect(() => {
    const formatted = new Intl.DateTimeFormat("sv-SE", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    setToday(formatted);
  }, []);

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

  const passwordEval = evaluatePassword(password);
  const confirmMismatch = confirmPassword.length > 0 && confirmPassword !== password;
  const usernameValid = usernameSchema.safeParse(draft.username).success;
  const canGoBack =
    stepIndex > 0 && (previewMode || !(steps[stepIndex - 1] === "password" && passwordDone));

  function goNext() {
    setError("");
    setFieldError("");
    setDirection("forward");
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  }

  function goBack() {
    if (!canGoBack) return;
    setError("");
    setFieldError("");
    setDirection("backward");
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
      setFieldError("兩次密碼輸入不一致。");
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
      if (idx >= 0) {
        setDirection("backward");
        setStepIndex(idx);
      }
      setFieldError("用戶名限 3 至 24 個字，可用文字、數字、底線或連字號。");
      requestAnimationFrame(() => usernameInputRef.current?.focus());
      return;
    }
    if (!draft.gender) {
      const idx = steps.indexOf("gender");
      if (idx >= 0) {
        setDirection("backward");
        setStepIndex(idx);
      }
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
          if (idx >= 0) {
            setDirection("backward");
            setStepIndex(idx);
          }
          requestAnimationFrame(() => {
            setFieldError(data.error);
            usernameInputRef.current?.focus();
          });
          return;
        }
        setError(data.error || "無法儲存設定，請稍後再試。");
        return;
      }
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
      if (!usernameValid) {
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

  const meta: Record<StepId, { title: string; wide?: boolean }> = {
    password: { title: "設定新密碼" },
    username: { title: "建立用戶名" },
    age: { title: "你的年齡是？" },
    gender: { title: "你的性別是？" },
    google: { title: "綁定 Google 帳號" },
    calendar: { title: "行事曆偏好", wide: true },
    accounting: { title: "記帳偏好", wide: true },
  };

  const stepMeta = meta[currentStep];
  const isOptional = ["google", "calendar", "accounting"].includes(currentStep);
  const isLast = stepIndex === steps.length - 1;
  const primaryLabel = busy
    ? "處理中"
    : previewMode
      ? isLast
        ? "完成"
        : "繼續"
      : currentStep === "password"
        ? hasDetails
          ? "更新密碼"
          : "繼續"
        : isLast
          ? "完成"
          : "繼續";

  const footer = (
    <Stack gap={8} fullWidth>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button
        type={
          !previewMode && (currentStep === "password" || currentStep === "username")
            ? "submit"
            : "button"
        }
        form={
          !previewMode && (currentStep === "password" || currentStep === "username")
            ? `setup-${currentStep}`
            : undefined
        }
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
          略過
        </Button>
      )}
      {!previewMode && isOptional && isLast && (
        <Button
          type="button"
          variant="ghost"
          fullWidth
          disabled={busy}
          onClick={() => void submitAll()}
        >
          略過
        </Button>
      )}
    </Stack>
  );

  return (
    <SetupWizard
      stepIndex={stepIndex}
      totalSteps={steps.length}
      direction={direction}
      stepLabels={previewMode ? steps.map((id) => meta[id].title) : undefined}
      onStepSelect={
        previewMode
          ? (nextIndex) => {
              setError("");
              setFieldError("");
              setDirection(nextIndex > stepIndex ? "forward" : "backward");
              setStepIndex(nextIndex);
            }
          : undefined
      }
      title={stepMeta.title}
      wide={stepMeta.wide}
      onBack={canGoBack ? goBack : undefined}
      headerLeft={<BrandMark size="sm" label="Hearth" />}
      headerRight={
        <Button variant="ghost" size="sm" disabled={busy || googleBusy} onClick={handleLogout}>
          登出
        </Button>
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
          <Stack gap={24} fullWidth>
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
                valid={passwordEval.valid}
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
                valid={passwordEval.valid && confirmPassword.length > 0 && !confirmMismatch}
                error={
                  confirmMismatch
                    ? "兩次密碼輸入不一致。"
                    : fieldError && passwordEval.valid
                      ? fieldError
                      : undefined
                }
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (fieldError) setFieldError("");
                  if (error) setError("");
                }}
              />
            </Stack>
            <PasswordStrength value={password} />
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
              valid={usernameValid}
              error={fieldError || undefined}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, username: event.target.value }));
                if (fieldError) setFieldError("");
                if (error) setError("");
              }}
            />
            <SetupUsernameChecks value={draft.username} />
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
          options={genders.map((value) => ({ value, label: value }))}
          onChange={(gender) => {
            setDraft((prev) => ({ ...prev, gender }));
            if (fieldError) setFieldError("");
          }}
        />
      )}

      {currentStep === "google" && (
        <SetupGoogleBlock email={email} linked={googleLinked}>
          {!googleLinked && !googleAvailable && (
            <Text muted small>
              尚未啟用 Google 登入服務。
            </Text>
          )}
          {!googleLinked && googleAvailable && (
            <Button
              variant="outline"
              size="lg"
              fullWidth
              disabled={googleBusy}
              onClick={handleGoogleLink}
            >
              <GoogleMark />
              {googleBusy ? "連線中" : "綁定 Google"}
            </Button>
          )}
          {googleStatus === "linked" && <Alert tone="success">已綁定 Google 帳號。</Alert>}
          {googleStatus === "failed" && (
            <Alert tone="danger">綁定失敗，請使用與登入信箱相同的 Google 帳號。</Alert>
          )}
        </SetupGoogleBlock>
      )}

      {currentStep === "calendar" && (
        <Stack gap={24} fullWidth>
          <SetupWeekPreview
            today={today}
            weekStart={draft.weekStart}
            showWeekends={draft.showWeekends}
            density={draft.density}
            startHour={draft.startHour}
            endHour={draft.endHour}
          />
          <SetupRowList>
            <SetupRow label="每週起始日">
              <SegmentedControl
                fullWidth
                label="每週起始日"
                options={WEEK_START_OPTIONS}
                value={draft.weekStart}
                onChange={(weekStart) => setDraft((prev) => ({ ...prev, weekStart }))}
              />
            </SetupRow>
            <SetupRow label="顯示週末" compactControl inlineOnMobile>
              <Switch
                label="顯示週末"
                hideLabel
                checked={draft.showWeekends}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, showWeekends: event.target.checked }))
                }
              />
            </SetupRow>
            <SetupRow label="時間格密度">
              <SegmentedControl
                fullWidth
                label="時間格密度"
                options={DENSITY_OPTIONS}
                value={draft.density}
                onChange={(density) => setDraft((prev) => ({ ...prev, density }))}
              />
            </SetupRow>
            <SetupRow label="顯示時間區間">
              <SetupTimePair>
                <Select
                  label="開始時間"
                  value={String(draft.startHour)}
                  options={START_HOURS}
                  onChange={(value) => {
                    if (!value) return;
                    const startHour = Number(value);
                    setDraft((prev) => ({
                      ...prev,
                      startHour,
                      endHour:
                        prev.endHour <= startHour ? Math.min(23, startHour + 1) : prev.endHour,
                    }));
                  }}
                />
                <Select
                  label="結束時間"
                  value={String(draft.endHour)}
                  options={END_HOURS}
                  onChange={(value) => {
                    if (!value) return;
                    const endHour = Number(value);
                    setDraft((prev) => ({
                      ...prev,
                      endHour,
                      startHour:
                        prev.startHour >= endHour ? Math.max(0, endHour - 1) : prev.startHour,
                    }));
                  }}
                />
              </SetupTimePair>
            </SetupRow>
          </SetupRowList>
        </Stack>
      )}

      {currentStep === "accounting" && (
        <Stack gap={24} fullWidth>
          <SetupBudgetPreview
            currency={draft.currency}
            monthlyBudget={draft.monthlyBudget}
            settlementDay={draft.settlementDay}
          />
          <SetupRowList>
            <SetupRow label="主要幣別">
              <Select
                label="主要幣別"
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
            </SetupRow>
            <SetupRow label="每月結算日">
              <NumberField
                hideLabel
                fullWidth
                label="每月結算日"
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
            </SetupRow>
            <SetupRow label="每月個人預算">
              <NumberField
                hideLabel
                fullWidth
                label="每月個人預算"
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
            </SetupRow>
          </SetupRowList>
        </Stack>
      )}
    </SetupWizard>
  );
}
