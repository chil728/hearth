"use client";

import { HearthLandscape } from "../../primitives/hearth-landscape";

import { username, emailError as validateEmail } from "@/domain/account-fields";

import NextLink from "next/link";
import { type FormEvent, useId, useRef, useState } from "react";
import { BrandMark, Button, GoogleMark, Link } from "../../primitives/base";
import { Alert } from "../../composites/feedback/feedback";
import { Form, TextField } from "../../primitives/fields";
import { type Theme, ThemeSwitch } from "../../primitives/theme";
import styles from "./login-screen.module.css";

export type LoginCredentials = {
  email: string;
  password: string;
};

export type LoginScreenProps = {
  registrationHref?: string;
  initialError?: string;
  children?: React.ReactNode;
  brand?: string;
  title?: string;
  homeHref?: string;
  submitLabel?: string;
  googleLabel?: string;
  showGoogleSignIn?: boolean;
  showPasswordReset?: boolean;
  forgotPasswordHref?: string;
  successMessage?: string;
  googleSuccessMessage?: string;
  successHref?: string;
  successLinkLabel?: string;
  showThemeSwitch?: boolean;
  initialTheme?: Theme;
  onThemeChange?: (theme:Theme)=>void;
  embedded?: boolean;
  onAuthenticate?: (credentials: LoginCredentials) => void | Promise<void>;
  onGoogleSignIn?: () => void | Promise<void>;
  onResetPassword?: (email: string) => void | Promise<void>;
};





export function LoginScreen({
  registrationHref, initialError, children,
  brand = "Hearth",
  title = "登入",
  homeHref = "/",
  submitLabel = "登入",
  googleLabel = "使用 Google 登入",
  showGoogleSignIn = true,
  showPasswordReset = true,
  forgotPasswordHref,
  successMessage = "已登入 Hearth。",
  googleSuccessMessage = "已透過 Google 登入 Hearth。",
  successHref,
  successLinkLabel = "前往行事曆",
  showThemeSwitch,
  initialTheme="system",
  onThemeChange,
  embedded = false,
  onAuthenticate,
  onGoogleSignIn,
  onResetPassword,
}: LoginScreenProps) {
  const uid = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const resetEmailRef = useRef<HTMLInputElement>(null);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [authError, setAuthError] = useState<string | undefined>(initialError);
  const [submitting, setSubmitting] = useState<"credentials" | "google" | "reset" | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>();
  const [resetSent, setResetSent] = useState<string>();

  const shouldShowThemeSwitch = showThemeSwitch ?? !embedded;
  const isBusy = submitting !== null;


  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    const trimmedEmail = email.trim();
    const nextEmailError = !trimmedEmail ? "請輸入用戶名或電子郵件。" : email.includes("@") ? validateEmail(email) : username.safeParse(email).success ? undefined : "請輸入有效的用戶名或電子郵件。";
    const nextPasswordError = !password ? "請輸入密碼。" : undefined;

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setAuthError(undefined);

    if (nextEmailError) {
      setStatusMessage(undefined);
      emailRef.current?.focus();
      return;
    }

    if (nextPasswordError) {
      setStatusMessage(undefined);
      passwordRef.current?.focus();
      return;
    }

    setSubmitting("credentials");
    try {
      await onAuthenticate?.({ email: trimmedEmail, password });
      setStatusMessage(successMessage);
    } catch (error) {
      setStatusMessage(undefined);
      requestAnimationFrame(() => passwordRef.current?.select());
      setAuthError(
        error instanceof Error && error.message
          ? error.message
          : "無法完成登入，請確認帳號與密碼後再試。",
      );
    } finally {
      setSubmitting(null);
    }
  }

  async function handleGoogleSignIn() {
    setEmailError(undefined);
    setPasswordError(undefined);
    setAuthError(undefined);
    setSubmitting("google");
    try {
      await onGoogleSignIn?.();
      setStatusMessage(googleSuccessMessage);
    } catch (error) {
      setStatusMessage(undefined);
      setAuthError(
        error instanceof Error && error.message ? error.message : "無法連線至 Google，請稍後再試。",
      );
    } finally {
      setSubmitting(null);
    }
  }

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const nextEmailError = validateEmail(email);

    setEmailError(nextEmailError);
    setAuthError(undefined);

    if (nextEmailError) {
      setResetSent(undefined);
      resetEmailRef.current?.focus();
      return;
    }

    setSubmitting("reset");
    try {
      await onResetPassword?.(trimmedEmail);
      setResetSent(`已寄送重設密碼連結至 ${trimmedEmail}。`);
    } catch (error) {
      setResetSent(undefined);
      setAuthError(
        error instanceof Error && error.message
          ? error.message
          : "無法寄送重設密碼連結，請稍後再試。",
      );
    } finally {
      setSubmitting(null);
    }
  }

  function enterResetMode() {
    setMode("reset");
    setEmailError(undefined);
    setPasswordError(undefined);
    setAuthError(undefined);
    setStatusMessage(undefined);
    setResetSent(undefined);
    requestAnimationFrame(() => resetEmailRef.current?.focus());
  }

  function backToLogin() {
    setMode("login");
    setEmailError(undefined);
    setAuthError(undefined);
    setResetSent(undefined);
    requestAnimationFrame(() => emailRef.current?.focus());
  }

  const headingText = mode === "login" ? title : "重設密碼";

  const forgotPasswordControl = (
    <Button
      variant="inline"
      href={forgotPasswordHref}
      disabled={isBusy}
      onClick={enterResetMode}
    >
      忘記密碼
    </Button>
  );

  const headerContent = (
    <>
      <NextLink href={homeHref} className={styles.brand}>
        <BrandMark size="md" />
        <span>{brand}</span>
      </NextLink>
      {shouldShowThemeSwitch && <ThemeSwitch label="外觀主題" value={theme} onChange={next=>{setTheme(next);onThemeChange?.(next)}} sync={!embedded} />}
    </>
  );

  const formContent = (
    <div className={styles.panel}>
      {embedded ? (
        <h2 className={styles.title}>{headingText}</h2>
      ) : (
        <h1 className={styles.title}>{headingText}</h1>
      )}

      {children ?? (mode === "login" ? (
        <Form label={title} onSubmit={handleSubmit}>
          <div className={styles.formBody}>
            <div className={styles.fields}>
              <TextField
                ref={emailRef}
                id={`${uid}-email`}
                label="用戶名或電子郵件"
                type="text"
                size="lg"
                autoComplete="username"
                autoCapitalize="none"
                name="email"
                maxLength={254}
                value={email}
                error={emailError}
                disabled={isBusy}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError(undefined);
                  if (authError) setAuthError(undefined);
                  if (statusMessage) setStatusMessage(undefined);
                }}
              />

              <TextField
                ref={passwordRef}
                id={`${uid}-password`}
                label="密碼"
                labelAction={showPasswordReset && forgotPasswordControl}
                type="password"
                size="lg"
                revealable
                name="password"
                autoComplete="current-password"
                value={password}
                error={passwordError}
                disabled={isBusy}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (passwordError) setPasswordError(undefined);
                  if (authError) setAuthError(undefined);
                  if (statusMessage) setStatusMessage(undefined);
                }}
              />
            </div>

            <div className={styles.actions}>
              <Button type="submit" size="lg" fullWidth disabled={isBusy} aria-busy={isBusy}>
                {submitting === "credentials" ? "登入中" : submitLabel}
              </Button>

              {showGoogleSignIn && (
                <>
                  <div className={styles.divider}>
                    <span>或</span>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    fullWidth
                    disabled={isBusy}
                    onClick={handleGoogleSignIn}
                  >
                    <GoogleMark />
                    <span>{submitting === "google" ? "正在連線 Google" : googleLabel}</span>
                  </Button>
                </>
              )}
            </div>

            {authError && <Alert tone="danger">{authError}</Alert>}

            {statusMessage && (
              <div className={styles.status}>
                <Alert tone="success">{statusMessage}</Alert>
                {successHref && (
                  <div className={styles.statusLink}>
                    <Link href={successHref} size="sm">
                      {successLinkLabel}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {registrationHref && (
              <p className={styles.registerPrompt}>
                <span>還沒有帳號？</span>
                <Link href={registrationHref} size="sm">
                  註冊帳號
                </Link>
              </p>
            )}
          </div>
        </Form>
      ) : (
        <Form label="重設密碼" onSubmit={handleResetSubmit}>
          <div className={styles.formBody}>
            <TextField
              ref={resetEmailRef}
              id={`${uid}-reset-email`}
              label="電子郵件"
              type="email"
              size="lg"
              autoComplete="email"
              inputMode="email"
              placeholder="name@example.com"
              value={email}
              error={emailError}
              disabled={isBusy}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(undefined);
                if (authError) setAuthError(undefined);
                if (resetSent) setResetSent(undefined);
              }}
            />

            <div className={styles.actions}>
              <Button type="submit" size="lg" fullWidth disabled={isBusy} aria-busy={isBusy}>
                {submitting === "reset" ? "寄送中" : "寄送重設連結"}
              </Button>
              <div className={styles.statusLink}>
                <Button variant="inline" disabled={isBusy} onClick={backToLogin}>
                  返回登入
                </Button>
              </div>
            </div>

            {authError && <Alert tone="danger">{authError}</Alert>}
            {resetSent && <Alert tone="success">{resetSent}</Alert>}
          </div>
        </Form>
      ))}
    </div>
  );

  return (
    <div className={styles.root} data-embedded={embedded || undefined}>
      {embedded ? (
        <div className={styles.header}>{headerContent}</div>
      ) : (
        <header className={styles.header}>{headerContent}</header>
      )}
      {embedded ? (
        <div className={styles.stage}>{formContent}</div>
      ) : (
        <main className={styles.stage}>
          <div className={styles.welcome}>
            <HearthLandscape />
            {formContent}
          </div>
        </main>
      )}
    </div>
  );
}
