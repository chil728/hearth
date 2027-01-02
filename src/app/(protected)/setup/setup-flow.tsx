"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  AccountingPreferences,
  Alert,
  Button,
  CalendarPreferenceFields,
  ChoiceList,
  ConfirmDialog,
  Form,
  GoogleMark,
  PasswordStrength,
  SetupGoogleBlock,
  SetupUsernameChecks,
  SetupWizard,
  Stack,
  TextField,
  type Theme,
  ThemeSwitch,
  WheelPicker,
} from "@/components/ui";
import {
  details,
  evaluatePassword,
  genders,
  passwordError,
  username as usernameSchema,
} from "@/domain/account-fields";
import { accountingSchema, calendarSchema, type PreferencePatch } from "@/domain/preferences";
import { startGoogle } from "@/features/auth/google";
import { rememberAppearance } from "@/features/workspace/appearance";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "@/features/workspace/defaults";

type StepId = "password" | "username" | "age" | "gender" | "google" | "calendar" | "accounting";
type Action = "password" | "details" | "google" | "logout";
type Field = "password" | "confirmPassword" | "username" | "gender";
type Issue = { target: Field | "request" | "unknown"; message: string };

// Only these non-secret fields can cross an OAuth redirect. Ignore unknown or stale storage keys.
const setupDraft = z.object({
  username: z.string().max(24),
  age: details.shape.age,
  gender: z.string().refine((value) => !value || details.shape.gender.safeParse(value).success),
  ...calendarSchema.pick({
    weekStart: true, showWeekends: true, density: true, startHour: true, endHour: true,
  }).shape,
  ...accountingSchema.pick({ currency: true, settlementDay: true, monthlyBudget: true }).shape,
});
type SetupDraft = z.infer<typeof setupDraft>;

function readDraft(key: string) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? setupDraft.safeParse(JSON.parse(raw)).data : undefined;
  } catch {
    return undefined;
  }
}

function storeDraft(key: string, draft?: SetupDraft) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(setupDraft.parse(draft)));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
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
  const steps = useMemo(() => {
    const list: StepId[] = [];
    if (previewMode || mustChangePassword) list.push("password");
    if (previewMode || !hasDetails) {
      list.push("username", "age", "gender");
      if (googleAvailable && (previewMode || !googleLinked || googleStatus)) list.push("google");
      list.push("calendar", "accounting");
    }
    return list;
  }, [previewMode, mustChangePassword, hasDetails, googleAvailable, googleLinked, googleStatus]);
  const [stepIndex, setStepIndex] = useState(() => {
    if (mustChangePassword && !previewMode) return 0;
    return Math.max(0, steps.indexOf(initialStep as StepId));
  });
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [today, setToday] = useState("");
  const [theme, setTheme] = useState(initialTheme);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState<Action>();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [issue, setIssue] = useState<Issue>();
  const [googleFailed, setGoogleFailed] = useState(googleStatus === "failed" && !googleLinked);
  const [restored, setRestored] = useState(false);
  const lock = useRef(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmInputRef = useRef<HTMLInputElement>(null);
  const usernameInputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const storageKey = `hearth:setup:${userId}`;
  const persistDraft = !hasDetails && !previewMode;
  const [initialDraft] = useState<SetupDraft>(() => ({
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

  const [draft, setDraft] = useState(initialDraft);
  const currentStep = steps[stepIndex];
  const passwordEval = evaluatePassword(password);
  const usernameValid = usernameSchema.safeParse(draft.username).success;
  const canGoBack = stepIndex > 0 && (previewMode || steps[stepIndex - 1] !== "password");
  const busy = Boolean(pending);
  const saving = pending === "password" || pending === "details";
  const hasChanges = Boolean(password || confirmPassword) || JSON.stringify(initialDraft) !== JSON.stringify(draft);

  useEffect(() => {
    setToday(new Intl.DateTimeFormat("sv-SE").format(new Date()));
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      lock.current = false;
      setPending(undefined);
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  useEffect(() => {
    if (!persistDraft) return;
    const saved = readDraft(storageKey);
    if (saved) setDraft(saved);
    setRestored(true);
  }, [storageKey, persistDraft]);

  useEffect(() => {
    if (restored && persistDraft) storeDraft(storageKey, draft);
  }, [storageKey, draft, persistDraft, restored]);

  function goTo(index: number) {
    if (index < 0 || index >= steps.length || index === stepIndex) return;
    setDirection(index > stepIndex ? "forward" : "backward");
    setIssue(undefined);
    setGoogleFailed(false);
    setPassword("");
    setConfirmPassword("");
    setStepIndex(index);
  }

  function invalid(target: Field, message: string) {
    if (target === "username" || target === "gender") goTo(steps.indexOf(target));
    setIssue({ target, message });
    requestAnimationFrame(() => {
      if (target === "username") usernameInputRef.current?.focus();
      if (target === "password") passwordInputRef.current?.focus();
      if (target === "confirmPassword") confirmInputRef.current?.focus();
      if (target === "gender") document.querySelector<HTMLInputElement>('input[name="setup-gender"]')?.focus();
    });
  }

  function accountDetails() {
    return {
      type: "details",
      username: draft.username,
      age: draft.age,
      gender: draft.gender,
      preferences: {
        calendar: {
          ...initialSettingsCalendarPrefs,
          ...initialPreferences?.calendar,
          weekStart: draft.weekStart,
          showWeekends: draft.showWeekends,
          density: draft.density,
          startHour: draft.startHour,
          endHour: draft.endHour,
        },
        accounting: {
          ...initialSettingsAccountingPrefs,
          ...initialPreferences?.accounting,
          currency: draft.currency,
          settlementDay: draft.settlementDay,
          monthlyBudget: draft.monthlyBudget,
        },
      },
    };
  }

  async function run(action: Action) {
    if (lock.current || previewMode) return;
    lock.current = true;
    // Enter can submit from a field that becomes inert during the save.
    if (action === "password" || action === "details") continueRef.current?.focus();
    setPending(action);
    setIssue(undefined);
    setGoogleFailed(false);
    let leaving = false;
    try {
      if (action === "google") {
        if (!storeDraft(storageKey, draft)) {
          setIssue({ target: "request", message: "瀏覽器無法暫存設定。請先略過，稍後到「帳號與安全」綁定。" });
          return;
        }
        await startGoogle(true, "setup");
        leaving = true;
        return;
      }

      const logout = action === "logout";
      const response = await fetch(logout ? "/api/session" : "/api/setup", {
        method: logout ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json", "X-Hearth-User": userId },
        signal: AbortSignal.timeout(20000),
        body: logout ? undefined : JSON.stringify(action === "password" ? { type: "password", password } : accountDetails()),
      });
      if (response.status === 401) {
        leaving = true;
        window.location.replace("/login");
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        const message = data.error || "無法儲存設定，請稍後再試。";
        if (response.status === 409 && message.includes("用戶名")) invalid("username", message);
        else if (action === "password" && response.status === 400) invalid("password", message);
        else if (response.status === 409 || response.status === 403) setIssue({ target: "unknown", message });
        else setIssue({ target: "request", message });
        return;
      }
      if (!data?.ok) throw new Error();
      if (action === "password" && !hasDetails) {
        goTo(stepIndex + 1);
        return;
      }
      storeDraft(storageKey);
      leaving = true;
      window.location.replace(logout ? "/login" : "/");
    } catch (error) {
      if (action === "google") {
        const message = error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
          ? error.message
          : "無法連線至 Google，請重試或略過。";
        setIssue({ target: "request", message });
      } else {
        const message = action === "logout" ? "無法確認登出結果，請重新檢查登入狀態。"
          : action === "password" ? "無法確認密碼是否已更新，請重新檢查帳號狀態。"
          : "無法確認儲存結果，請重新檢查帳號狀態。";
        setIssue({ target: "unknown", message });
      }
    } finally {
      if (!leaving) {
        lock.current = false;
        setPending(undefined);
        setConfirmLogout(false);
      }
    }
  }

  function handleContinue() {
    if (lock.current || issue?.target === "unknown") return;
    if (previewMode) {
      if (currentStep === "accounting") window.location.replace("/");
      else goTo(stepIndex + 1);
      return;
    }
    if (currentStep === "password") {
      const message = passwordError(password);
      if (message) return invalid("password", message);
      if (confirmPassword !== password) return invalid("confirmPassword", "兩次密碼輸入不一致。");
      void run("password");
      return;
    }
    if ((currentStep === "username" || currentStep === "accounting") && !usernameValid) {
      return invalid("username", "請輸入符合下列條件的用戶名。");
    }
    if ((currentStep === "gender" || currentStep === "accounting") && !draft.gender) {
      return invalid("gender", "請選擇性別，或選擇「不透露」。");
    }
    if (currentStep === "accounting") void run("details");
    else goTo(stepIndex + 1);
  }

  const meta: Record<StepId, { title: string; description?: string }> = {
    password: {
      title: "設定新密碼",
      description: previewMode ? undefined : "新密碼會立即生效，其他裝置也會登出。",
    },
    username: {
      title: "建立用戶名",
      description: "可用來登入，建立後無法更改。",
    },
    age: { title: "年齡", description: "年齡與性別只有你能在個人資料中查看。" },
    gender: { title: "性別" },
    google: {
      title: "Google 登入",
      description: googleLinked ? undefined : "請選擇與登入信箱相同的 Google 帳號。",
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
    <>
      <SetupWizard
        stepIndex={stepIndex}
        totalSteps={steps.length}
        direction={direction}
        preview={previewMode}
        previewTheme={theme}
        pending={busy}
        wide={currentStep === "calendar" || currentStep === "accounting"}
        initial={currentStep !== "password" && usernameValid ? draft.username : undefined}
        stepLabels={steps.map((id) => meta[id].title)}
        onStepSelect={previewMode ? goTo : undefined}
        title={stepMeta.title}
        description={stepMeta.description}
        onBack={canGoBack && issue?.target !== "unknown" ? () => goTo(stepIndex - 1) : undefined}
        headerRight={
          <>
            <ThemeSwitch
              value={theme}
              sync={!previewMode}
              label="外觀主題"
              onChange={(next) => {
                setTheme(next);
                if (!previewMode) rememberAppearance(next);
              }}
            />
            {previewMode ? (
              <Button variant="ghost" size="sm" href="/">回總覽</Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                aria-busy={pending === "logout"}
                onClick={() => hasChanges ? setConfirmLogout(true) : run("logout")}
              >
                {pending === "logout" ? "登出中" : "登出"}
              </Button>
            )}
          </>
        }
        feedback={
          (issue?.target === "request" || issue?.target === "unknown") && (
            <Alert tone={issue.target === "unknown" ? "warning" : "danger"}>{issue.message}</Alert>
          )
        }
        footer={
          issue?.target === "unknown" ? (
            <Button size="lg" fullWidth onClick={() => window.location.reload()}>重新檢查帳號</Button>
          ) : (
            <Button
              ref={continueRef}
              type={isForm ? "submit" : "button"}
              form={isForm ? `setup-${currentStep}` : undefined}
              size="lg"
              fullWidth
              disabled={busy && !saving}
              aria-disabled={busy}
              aria-busy={saving}
              onClick={isForm ? undefined : handleContinue}
            >
              {saving ? "儲存中" : primaryLabel}
            </Button>
          )
        }
      >
        {currentStep === "password" && (
          <Form
            id="setup-password"
            label={stepMeta.title}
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
                autoComplete={previewMode ? "off" : "new-password"}
                maxLength={256}
                value={password}
                valid={passwordEval.valid}
                error={issue?.target === "password" ? issue.message : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (issue?.target !== "unknown") setIssue(undefined);
                }}
              />
              <TextField
                ref={confirmInputRef}
                label="確認新密碼"
                type="password"
                size="lg"
                revealable
                autoComplete={previewMode ? "off" : "new-password"}
                maxLength={256}
                value={confirmPassword}
                valid={passwordEval.valid && confirmPassword === password}
                error={issue?.target === "confirmPassword" ? issue.message : undefined}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (issue?.target === "confirmPassword") setIssue(undefined);
                }}
              />
              <PasswordStrength id="setup-password-rules" value={password} compact />
            </Stack>
          </Form>
        )}

        {currentStep === "username" && (
          <Form
            id="setup-username"
            label={stepMeta.title}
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
                spellCheck={false}
                maxLength={24}
                value={draft.username}
                valid={usernameValid}
                error={issue?.target === "username" ? issue.message : undefined}
                onChange={(event) => {
                  setDraft((prev) => ({ ...prev, username: event.target.value }));
                  if (issue?.target === "username") setIssue(undefined);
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
            name="setup-gender"
            value={draft.gender}
            error={issue?.target === "gender" ? issue.message : undefined}
            options={genders.map((value) => ({ value, label: value }))}
            onChange={(gender) => {
              setDraft((prev) => ({ ...prev, gender }));
              if (issue?.target === "gender") setIssue(undefined);
            }}
          />
        )}

        {currentStep === "google" && (
          <SetupGoogleBlock email={email} linked={googleLinked}>
            {!googleLinked && (
              <Button
                variant="outline"
                size="lg"
                fullWidth
                disabled={busy || previewMode}
                aria-busy={pending === "google"}
                onClick={() => run("google")}
              >
                <GoogleMark />
                {pending === "google" ? "連線中" : "綁定 Google"}
              </Button>
            )}
            {googleFailed && <Alert tone="danger">Google 綁定未完成，請重試或略過。</Alert>}
          </SetupGoogleBlock>
        )}

        {currentStep === "calendar" && (
          <CalendarPreferenceFields
            today={today}
            language={initialPreferences?.language}
            timeFormat={initialPreferences?.timeFormat}
            value={draft}
            onChange={(changes) => setDraft((prev) => ({ ...prev, ...changes }))}
          />
        )}

        {currentStep === "accounting" && (
          <AccountingPreferences
            today={today}
            value={draft}
            onChange={(changes) => setDraft((prev) => ({ ...prev, ...changes }))}
          />
        )}
      </SetupWizard>
      <ConfirmDialog
        title="登出並捨棄設定？"
        message="登出會清除尚未儲存的輸入。已更新的密碼仍然有效。"
        confirmLabel="捨棄並登出"
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => run("logout")}
      />
    </>
  );
}
