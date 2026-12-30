"use client";
import { useRef, useState } from "react";
import {
  LoginScreen,
  Form,
  TextField,
  Stack,
  Text,
  Button,
  Link,
  Alert,
  PasswordStrength,
  type Theme,
} from "@/components/ui";
import { emailError, evaluatePassword, passwordError } from "@/domain/account-fields";
import { rememberAppearance } from "@/features/workspace/appearance";

export function AccountForm({ initialTheme }: { initialTheme: Theme }) {
  const [step, setStep] = useState<"email" | "verify" | "done">("email");
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const first = useRef<HTMLInputElement>(null);
  const second = useRef<HTMLInputElement>(null);
  const title = {
    email: "註冊帳號",
    verify: "驗證電子郵件",
    done: "等待管理員核准",
  }[step];
  const pwEval = evaluatePassword(password);

  function issue(message: string, field = first) {
    setError(message);
    requestAnimationFrame(() => field.current?.focus());
  }

  async function submit(resend = false) {
    if (busy) return;
    setError("");
    setResent(false);
    const invalid = emailError(email);
    if (invalid) return issue(invalid);
    if (step === "verify" && !resend) {
      if (!/^[0-9]{6}$/.test(code)) return issue("請輸入 6 位數驗證碼。");
      const pwErr = passwordError(password);
      if (pwErr) return issue(pwErr, second);
    }
    setBusy(true);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          ...(step === "verify" && !resend ? { code, password } : {}),
        }),
      });
      if (!response.ok) return issue((await response.json()).error);
      if (step === "verify" && !resend) {
        setPassword("");
        setStep("done");
      } else {
        setResent(resend);
        setCode("");
        setStep("verify");
        requestAnimationFrame(() => first.current?.focus());
      }
    } catch {
      issue("無法連線，請稍後再試。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LoginScreen
      title={title}
      initialTheme={initialTheme}
      onThemeChange={(t) => rememberAppearance(t)}
    >
      <Form
        label={title}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Stack gap={16} fullWidth>
          {step === "email" && (
            <>
              <Text muted>驗證信箱後，管理員會審核你的申請。</Text>
              <TextField
                label="電子郵件"
                ref={first}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                maxLength={254}
              />
            </>
          )}
          {step === "verify" && (
            <>
              <Text muted>請到 {email} 收取驗證碼，10 分鐘內有效。已註冊的信箱請直接登入。</Text>
              <TextField
                label="6 位數驗證碼"
                ref={first}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <TextField
                label="設定密碼"
                ref={second}
                type="password"
                revealable
                autoComplete="new-password"
                maxLength={256}
                value={password}
                valid={pwEval.valid}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordStrength value={password} compact />
            </>
          )}
          {step === "done" && (
            <Text>信箱已驗證。核准後，請用電子郵件和密碼登入，完成個人設定。</Text>
          )}
          {resent && <Alert tone="success">已重新申請驗證碼，請使用最新一封信的驗證碼。</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}
          {step !== "done" && (
            <Button
              fullWidth
              size="lg"
              type="submit"
              disabled={busy || (step === "verify" && !pwEval.valid)}
            >
              {busy ? "處理中" : step === "email" ? "寄送驗證碼" : "驗證並申請加入"}
            </Button>
          )}
          {step === "verify" && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => submit(true)}>
              重寄驗證碼
            </Button>
          )}
          <Link href="/login">返回登入</Link>
        </Stack>
      </Form>
    </LoginScreen>
  );
}
