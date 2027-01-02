"use client";

import { type FormEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { emailError as validateEmail, username } from "@/domain/account-fields";
import { Alert } from "../../composites/feedback/feedback";
import { Navbar } from "../../composites/layout/navbar";
import { Button, GoogleMark, Link } from "../../primitives/base";
import { Form, TextField } from "../../primitives/fields";
import { HearthLandscape } from "../../primitives/hearth-landscape";
import { type Theme, ThemeSwitch } from "../../primitives/theme";
import styles from "./login-screen.module.css";

export type LoginCredentials = {
  email: string;
  password: string;
};

type LoginAction = "credentials" | "google" | "reset";
type Notice = { action: LoginAction; tone: "success" | "danger" | "info"; message: string };

export type LoginScreenProps = {
  registrationHref?: string;
  initialError?: string;
  children?: ReactNode;
  brand?: string;
  title?: string;
  focusTitle?: boolean;
  homeHref?: string;
  submitLabel?: string;
  googleLabel?: string;
  showGoogleSignIn?: boolean;
  showPasswordReset?: boolean;
  forgotPasswordHref?: string;
  successMessage?: string;
  redirectOnSuccess?: boolean;
  googleSuccessMessage?: string;
  successHref?: string;
  successLinkLabel?: string;
  showThemeSwitch?: boolean;
  initialTheme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  embedded?: boolean;
  onAuthenticate?: (credentials: LoginCredentials) => void | Promise<void>;
  onGoogleSignIn?: () => void | Promise<void>;
  onResetPassword?: (email: string) => void | Promise<void>;
};

export function LoginScreen({
  registrationHref,
  initialError,
  children,
  brand = "Hearth",
  title = "登入",
  focusTitle,
  homeHref = "/",
  submitLabel = "登入",
  googleLabel = "使用 Google 登入",
  showGoogleSignIn = true,
  showPasswordReset = true,
  forgotPasswordHref,
  successMessage = "已登入 Hearth。",
  redirectOnSuccess = false,
  googleSuccessMessage = "已透過 Google 登入 Hearth。",
  successHref,
  successLinkLabel = "前往行事曆",
  showThemeSwitch,
  initialTheme = "system",
  onThemeChange,
  embedded = false,
  onAuthenticate,
  onGoogleSignIn,
  onResetPassword,
}: LoginScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [reset, setReset] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [pending, setPending] = useState<LoginAction>();
  const [notice, setNotice] = useState<Notice | undefined>(initialError
    ? { action: "google", tone: "danger", message: initialError }
    : undefined);
  const busy = Boolean(pending);
  const submitting = pending === "credentials" || pending === "reset";
  const Heading = embedded ? "h2" : "h1";
  const Stage = embedded ? "div" : "main";

  useLayoutEffect(() => {
    if (focusTitle) heading.current?.focus();
  }, [focusTitle]);

  useEffect(() => {
    // Returning from a provider with the browser Back button can restore a frozen form.
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      lock.current = false;
      setPending(undefined);
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  function changeMode(next: boolean) {
    if (lock.current) return;
    setReset(next);
    setEmailError(undefined);
    setPasswordError(undefined);
    setNotice(undefined);
    requestAnimationFrame(() => emailRef.current?.focus());
  }

  async function run(
    action: LoginAction,
    operation: (() => void | Promise<void>) | undefined,
    success: string,
  ) {
    if (lock.current) return;
    setNotice(undefined);
    setEmailError(undefined);
    setPasswordError(undefined);
    if (!operation) {
      setNotice({ action, tone: "info", message: "這是操作預覽，資料不會送出。" });
      return;
    }
    lock.current = true;
    setPending(action);
    let redirecting = false;
    try {
      await operation();
      redirecting = redirectOnSuccess && action !== "reset";
      if (!redirecting) setNotice({ action, tone: "success", message: success });
    } catch (error) {
      setNotice({
        action,
        tone: "danger",
        message: error instanceof Error && error.message ? error.message : "無法連線，請稍後再試。",
      });
      if (action !== "google") {
        requestAnimationFrame(() => (reset ? emailRef : passwordRef).current?.focus());
      }
    } finally {
      if (!redirecting) {
        lock.current = false;
        setPending(undefined);
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const address = email.trim();
    const invalidEmail = reset || address.includes("@")
      ? validateEmail(address)
      : !address
        ? "請輸入用戶名或電子郵件。"
        : !username.safeParse(address).success
          ? "請輸入有效的用戶名或電子郵件。"
          : undefined;
    const invalidPassword = !reset && !password ? "請輸入密碼。" : undefined;
    if (invalidEmail || invalidPassword) {
      setNotice(undefined);
      setEmailError(invalidEmail);
      setPasswordError(invalidPassword);
      return;
    }
    if (reset) {
      void run("reset", onResetPassword && (() => onResetPassword(address)), `已寄送重設密碼連結至 ${address}。`);
    } else {
      void run("credentials", onAuthenticate && (() => onAuthenticate({ email: address, password })), successMessage);
    }
  }

  const feedback = notice && (
    <div className={styles.notice}>
      <Alert tone={notice.tone}>{notice.message}</Alert>
      {notice.tone === "success" && notice.action !== "reset" && successHref && (
        <Link href={successHref}>{successLinkLabel}</Link>
      )}
    </div>
  );

  return (
    <div className={styles.root} data-embedded={embedded || undefined} data-theme-preview={embedded ? theme : undefined}>
      <Navbar
        variant="plain"
        brand={brand}
        brandHref={homeHref}
        actions={(showThemeSwitch ?? !embedded) && (
          <ThemeSwitch
            label="外觀主題"
            value={theme}
            sync={!embedded}
            onChange={(next) => {
              setTheme(next);
              onThemeChange?.(next);
            }}
          />
        )}
      />
      <Stage className={styles.stage} data-custom-form={children ? "" : undefined}>
        <div className={styles.landscape}>
          <HearthLandscape />
        </div>
        <div className={styles.panel}>
          <div className={styles.heading}>
            <Heading ref={heading} tabIndex={-1} className={styles.title}>
              {reset ? "重設密碼" : title}
            </Heading>
            {!children && !reset && registrationHref && (
              <Link href={registrationHref}>註冊帳號</Link>
            )}
          </div>
          {children ?? (
            <Form label={reset ? "重設密碼" : title} onSubmit={submit} autoComplete="on">
              <div className={styles.formBody}>
                <div className={styles.fields}>
                  <TextField
                    ref={emailRef}
                    label={reset ? "電子郵件" : "用戶名或電子郵件"}
                    type={reset ? "email" : "text"}
                    size="lg"
                    autoComplete={reset ? "email" : "username"}
                    autoCapitalize="none"
                    spellCheck={false}
                    name="email"
                    maxLength={254}
                    value={email}
                    error={emailError}
                    readOnly={busy}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setEmailError(undefined);
                      setNotice(undefined);
                    }}
                  />
                  {!reset && (
                    <TextField
                      ref={passwordRef}
                      label="密碼"
                      labelAction={showPasswordReset && (
                        forgotPasswordHref
                          ? <Link href={forgotPasswordHref}>忘記密碼</Link>
                          : <Button variant="inline" disabled={busy} onClick={() => changeMode(true)}>忘記密碼</Button>
                      )}
                      type="password"
                      size="lg"
                      revealable
                      name="password"
                      autoComplete="current-password"
                      value={password}
                      error={passwordError}
                      readOnly={busy}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setPasswordError(undefined);
                        setNotice(undefined);
                      }}
                    />
                  )}
                </div>
                <div className={styles.actions}>
                  {notice?.action !== "google" && feedback}
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    disabled={pending === "google"}
                    aria-disabled={busy}
                    aria-busy={submitting}
                  >
                    {reset
                      ? pending === "reset" ? "寄送中" : "寄送重設連結"
                      : pending === "credentials" ? "登入中" : submitLabel}
                  </Button>
                  {reset && (
                    <Button variant="ghost" size="lg" disabled={busy} onClick={() => changeMode(false)}>
                      返回登入
                    </Button>
                  )}
                  {!reset && showGoogleSignIn && (
                    <Button
                      variant="outline"
                      size="lg"
                      fullWidth
                      disabled={submitting}
                      aria-disabled={busy}
                      aria-busy={pending === "google"}
                      onClick={() => run("google", onGoogleSignIn, googleSuccessMessage)}
                    >
                      <GoogleMark />
                      {pending === "google" ? "正在連線 Google" : googleLabel}
                    </Button>
                  )}
                  {notice?.action === "google" && feedback}
                </div>
              </div>
            </Form>
          )}
        </div>
      </Stage>
    </div>
  );
}
