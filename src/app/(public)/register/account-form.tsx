"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Alert,
  Button,
  Form,
  Link,
  LoginScreen,
  PasswordStrength,
  Stack,
  Text,
  TextField,
  type Theme,
} from "@/components/ui";
import { emailError, evaluatePassword, passwordError } from "@/domain/account-fields";
import { rememberAppearance } from "@/features/workspace/appearance";

type Action = "send" | "resend" | "verify";
type Issue = { target: "email" | "code" | "password" | "delivery" | "request"; message: string };
const titles = { email: "註冊帳號", verify: "驗證電子郵件", done: "等待管理員核准" };
const codeLifetime = 10 * 60 * 1000;

function normalizeCode(input: string) {
  return input.normalize("NFKC").replace(/\s/g, "");
}

export function AccountForm({ initialTheme }: { initialTheme: Theme }) {
  const [step, setStep] = useState<keyof typeof titles>("email");
  const [pending, setPending] = useState<Action>();
  const [issue, setIssue] = useState<Issue>();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [resent, setResent] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number>();
  const [expired, setExpired] = useState(false);
  const lock = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const resendRef = useRef<HTMLButtonElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const rules = useId();
  const busy = Boolean(pending);
  const submitting = pending === "send" || pending === "verify";
  const title = titles[step];

  useEffect(() => {
    if (!expiresAt) return;
    const timer = setTimeout(() => {
      if (!lock.current && document.activeElement === submitRef.current) resendRef.current?.focus();
      setExpired(true);
      setResent(false);
    }, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt]);

  function editCode(value: string) {
    setCode(value);
    setResent(false);
    if (issue?.target === "code") setIssue(undefined);
  }

  function correctEmail() {
    if (lock.current) return;
    setStep("email");
    setCode("");
    setIssue(undefined);
    setExpiresAt(undefined);
    setExpired(false);
    setResent(false);
    requestAnimationFrame(() => emailRef.current?.focus());
  }

  async function submit(action: Action) {
    if (lock.current || step === "done") return;
    const verify = action === "verify";
    const address = email.trim();
    setIssue(undefined);
    setResent(false);
    const invalid = emailError(address);
    if (invalid) {
      setIssue({ target: "email", message: invalid });
      return;
    }
    if (verify) {
      if (expired || (expiresAt && Date.now() >= expiresAt)) {
        setExpired(true);
        resendRef.current?.focus();
        return;
      }
      if (!/^[0-9]{6}$/.test(code)) {
        setIssue({ target: "code", message: "請輸入 6 位數驗證碼。" });
        return;
      }
      const message = passwordError(password);
      if (message) {
        setIssue({ target: "password", message });
        return;
      }
    }
    lock.current = true;
    setPending(action);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify(verify ? { email: address, code, password } : { email: address }),
      });
      const data = await response.json();
      if (!response.ok) {
        const invalidCode = verify && response.status === 400;
        setIssue({
          target: invalidCode ? "code" : action === "resend" ? "delivery" : "request",
          message: data.error || "暫時無法註冊，請稍後再試。",
        });
        if (invalidCode) requestAnimationFrame(() => codeRef.current?.focus());
        return;
      }
      if (!data?.ok) throw new Error();
      setCode("");
      setExpired(false);
      if (verify) {
        setPassword("");
        setExpiresAt(undefined);
        setStep("done");
      } else {
        setEmail(address);
        setExpiresAt(Date.now() + codeLifetime);
        setResent(action === "resend");
        setStep("verify");
        requestAnimationFrame(() => codeRef.current?.focus());
      }
    } catch {
      if (!verify) {
        // A new code may have arrived even if the response was lost.
        setEmail(address);
        setExpired(false);
        setExpiresAt(Date.now() + codeLifetime);
        setStep("verify");
        requestAnimationFrame(() => codeRef.current?.focus());
      }
      setIssue({
        target: verify ? "request" : "delivery",
        message: verify
          ? "未收到申請結果。請先用這組信箱和密碼登入，確認申請狀態。"
          : "無法確認寄送結果，請先查看收件匣，再決定是否重寄。",
      });
    } finally {
      setPending(undefined);
      lock.current = false;
    }
  }

  return (
    <LoginScreen
      title={title}
      focusTitle={step === "done"}
      initialTheme={initialTheme}
      onThemeChange={(theme) => rememberAppearance(theme)}
    >
      {step === "done" ? (
        <Stack gap={24}>
          <Text>核准後，請用 {email} 和剛設定的密碼登入。</Text>
          <Button size="lg" href="/login" fullWidth>返回登入</Button>
        </Stack>
      ) : (
        <Form
          label={title}
          autoComplete="on"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(step === "email" ? "send" : "verify");
          }}
        >
          <Stack gap={16} fullWidth>
            {step === "email" ? (
              <>
                <Text muted>驗證後須由管理員核准。已註冊的信箱不會收到驗證碼。</Text>
                <TextField
                  label="電子郵件"
                  ref={emailRef}
                  name="email"
                  type="email"
                  size="lg"
                  value={email}
                  error={issue?.target === "email" ? issue.message : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setIssue(undefined);
                  }}
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  readOnly={busy}
                  maxLength={254}
                />
              </>
            ) : (
              <>
                <Stack gap={4} fullWidth>
                  <Stack direction="row" gap={4} justify="space-between" fullWidth>
                    <Text>{email}</Text>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={correctEmail}>更正信箱</Button>
                  </Stack>
                  <Text muted>驗證碼 10 分鐘內有效，最多可試 5 次。</Text>
                  {issue?.target === "delivery" && <Alert tone="danger">{issue.message}</Alert>}
                  {resent && <Alert tone="success">請使用最新一封信的驗證碼。</Alert>}
                </Stack>
                <TextField
                  label="6 位數驗證碼"
                  labelAction={
                    <Button
                      ref={resendRef}
                      variant="ghost"
                      size="sm"
                      disabled={submitting}
                      aria-disabled={busy}
                      aria-busy={pending === "resend"}
                      onClick={() => submit("resend")}
                    >
                      {pending === "resend" ? "重寄中" : "重寄驗證碼"}
                    </Button>
                  }
                  ref={codeRef}
                  size="lg"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  readOnly={busy}
                  error={expired && !busy ? "驗證碼已過期，請重寄。" : issue?.target === "code" ? issue.message : undefined}
                  onPaste={(event) => {
                    if (busy) return;
                    const pasted = normalizeCode(event.clipboardData.getData("text"));
                    if (!/^\d{6}$/.test(pasted)) return;
                    event.preventDefault();
                    editCode(pasted);
                  }}
                  onChange={(event) => editCode(normalizeCode(event.target.value))}
                />
                <Stack gap={4} fullWidth>
                  <TextField
                    label="設定密碼"
                    name="password"
                    size="lg"
                    type="password"
                    revealable
                    readOnly={busy}
                    autoComplete="new-password"
                    aria-describedby={rules}
                    maxLength={256}
                    value={password}
                    valid={evaluatePassword(password).valid}
                    error={issue?.target === "password" ? issue.message : undefined}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (issue?.target === "password") setIssue(undefined);
                    }}
                  />
                  <PasswordStrength id={rules} value={password} compact />
                </Stack>
              </>
            )}
            {issue?.target === "request" && <Alert tone="danger">{issue.message}</Alert>}
            <Button
              ref={submitRef}
              fullWidth
              size="lg"
              type="submit"
              disabled={pending === "resend" || (expired && !submitting)}
              aria-disabled={busy || expired}
              aria-busy={submitting}
            >
              {step === "email"
                ? pending === "send" ? "寄送中" : "寄送驗證碼"
                : pending === "verify" ? "驗證中" : "驗證並申請加入"}
            </Button>
            <Stack align="center"><Link href="/login" size="lg">返回登入</Link></Stack>
          </Stack>
        </Form>
      )}
    </LoginScreen>
  );
}
