"use client";

import { HearthLandscape } from "../primitives/hearth-landscape";

import { username, emailError as validateEmail } from "@/account-fields";

import NextLink from "next/link";
import { type FormEvent, useId, useRef, useState } from "react";
import { BrandMark, Button, Link } from "../primitives/base";
import { Alert } from "../components/feedback";
import { Form, TextField } from "../primitives/fields";
import { type Theme, ThemeSwitch } from "../primitives/theme";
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



function GoogleMark() {
  return (
    <svg className={styles.googleMark} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96"
      />
    </svg>
  );
}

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

            {registrationHref && <div className={styles.statusLink}><Link href={registrationHref}>註冊帳號</Link></div>}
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
