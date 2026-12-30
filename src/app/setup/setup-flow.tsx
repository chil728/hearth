"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccountingPreferences,
  Alert,
  CalendarPreferenceFields,
  Button,
  ChoiceList,
  Form,
  GoogleMark,
  PasswordStrength,
  SetupGoogleBlock,
  SetupUsernameChecks,
  SetupWizard,
  Stack,
  Text,
  TextField,
  type Theme,
  ThemeSwitch,
  WheelPicker,
} from "@/components/ui";
import {
  evaluatePassword,
  genders,
  passwordError,
  username as usernameSchema,
} from "@/domain/account-fields";
import type { PreferencePatch } from "@/domain/preferences";
import { rememberAppearance } from "@/features/workspace/appearance";
import { startGoogle } from "@/features/auth/google";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "@/features/workspace/defaults";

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
  initialTheme,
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
  initialTheme: Theme;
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
  const [today, setToday] = useState("");
  const [theme, setTheme] = useState(initialTheme);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];
  const [passwordDone, setPasswordDone] = useState(!mustChangePassword);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const pending = busy || googleBusy || loggingOut;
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
    if (previewMode || hasDetails) return;
    const saved = readDraft(userId);
    if (Object.keys(saved).length > 0) {
      setDraft((prev) => ({ ...prev, ...saved }));
    }
  }, [userId, previewMode, hasDetails]);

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
    if (!usernameValid) {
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
    if (pending) return;
    setLoggingOut(true);
    setError("");
    try {
      const res = await fetch("/api/session", { method: "DELETE" });
      if (!res.ok) {
        setError("登出失敗，請再試一次。");
        return;
      }
      clearDraft(userId);
      window.location.replace("/login");
    } catch {
      setError("登出失敗，請再試一次。");
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleGoogleLink() {
    if (pending || previewMode) return;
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
    if (pending) return;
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

  const meta: Record<StepId, { title: string; description?: string }> = {
    password: {
      title: "設定新密碼",
      description: "繼續後，新密碼會立即生效。",
    },
    username: {
      title: "建立用戶名",
      description: "以後可以用它登入，建立後就無法更改。",
    },
    age: {
      title: "你的年齡是？",
      description: "上下滑動，或點選中間的數字直接輸入。",
    },
    gender: {
      title: "你的性別是？",
      description: "只有你能在個人資料中看到這項選擇。",
    },
    google: {
      title: "綁定 Google 帳號",
      description: !googleLinked && googleAvailable ? "請選擇與登入信箱相同的 Google 帳號。" : undefined,
    },
    calendar: { title: "行事曆偏好" },
    accounting: { title: "記帳偏好" },
  };
  const stepMeta = meta[currentStep];
  const isForm = currentStep === "password" || currentStep === "username";
  let primaryLabel = "繼續";
  if (currentStep === "google" && !googleLinked && !previewMode) primaryLabel = "略過";
  if (currentStep === "accounting") primaryLabel = previewMode ? "結束預覽" : "完成";
  if (currentStep === "password" && hasDetails && !previewMode) primaryLabel = "更新密碼";

  return (
    <SetupWizard
      stepIndex={stepIndex}
      totalSteps={steps.length}
      direction={direction}
      preview={previewMode}
      pending={pending}
      initial={currentStep !== "password" && usernameValid ? draft.username : undefined}
      stepLabels={steps.map((id) => meta[id].title)}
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
      description={stepMeta.description}
      onBack={canGoBack ? goBack : undefined}
      headerRight={
        <>
          <ThemeSwitch
            value={theme}
            label="外觀主題"
            onChange={(next) => {
              setTheme(next);
              rememberAppearance(next);
            }}
          />
          {previewMode ? (
            <Button variant="ghost" size="sm" href="/">回總覽</Button>
          ) : (
            <Button variant="ghost" size="sm" disabled={pending} onClick={handleLogout}>
              {loggingOut ? "登出中" : "登出"}
            </Button>
          )}
        </>
      }
      feedback={error && <Alert tone="danger">{error}</Alert>}
      footer={
        <Button
          type={isForm ? "submit" : "button"}
          form={isForm ? `setup-${currentStep}` : undefined}
          size="lg"
          fullWidth
          disabled={pending}
          aria-busy={busy}
          onClick={isForm ? undefined : handleContinue}
        >
          {busy ? "儲存中" : primaryLabel}
        </Button>
      }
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
                aria-describedby="setup-password-rules"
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
            <PasswordStrength id="setup-password-rules" value={password} />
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
              aria-describedby="setup-username-rules"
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
            <SetupUsernameChecks id="setup-username-rules" value={draft.username} />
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
              disabled={pending || previewMode}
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

      {currentStep === "calendar" && today && (
        <CalendarPreferenceFields
          today={today}
          value={draft}
          onChange={(changes) => setDraft((prev) => ({ ...prev, ...changes }))}
        />
      )}

      {currentStep === "accounting" && (
        <AccountingPreferences
          value={draft}
          onChange={(changes) => setDraft((prev) => ({ ...prev, ...changes }))}
        />
      )}
    </SetupWizard>
  );
}
