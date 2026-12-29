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
  Select,
  type Theme,
} from "@/components/ui";
import { emailError, username, genders } from "@/account-fields";
import { rememberAppearance } from "./appearance";

export function AccountForm({ userId, initialTheme }: { userId?: string; initialTheme: Theme }) {
  const [step, setStep] = useState<"email" | "verify" | "done" | "setup">(
    userId ? "setup" : "email",
  );
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<string>("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const first = useRef<HTMLInputElement>(null);
  const second = useRef<HTMLInputElement>(null);
  const title = {
    email: "註冊帳號",
    verify: "驗證電子郵件",
    done: "等待管理員核准",
    setup: "設定基本資料",
  }[step];
  function issue(message: string, field = first) {
    setError(message);
    requestAnimationFrame(() => field.current?.focus());
  }
  async function submit(resend = false) {
    if (busy) return;
    setError("");
    setResent(false);
    if (step === "setup") {
      if (!username.safeParse(name).success)
        return issue("用戶名限 3 至 24 個字，可用文字、數字、底線或連字號。");
      if (!/^[0-9]{1,3}$/.test(age) || Number(age) < 1 || Number(age) > 120)
        return issue("請輸入 1 至 120 的整數。", second);
      if (!gender) return setError("請選擇性別，也可以選擇不透露。");
    } else {
      const invalid = emailError(email);
      if (invalid) return issue(invalid);
      if (step === "verify" && !resend) {
        if (!/^[0-9]{6}$/.test(code)) return issue("請輸入 6 位數驗證碼。");
        if (password.length < 12) return issue("密碼至少需要 12 個字元。", second);
      }
    }
    setBusy(true);
    try {
      const response = await fetch(userId ? "/api/setup" : "/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(userId ? { "X-Hearth-User": userId } : {}),
        },
        body: JSON.stringify(
          userId
            ? { username: name, age: Number(age), gender }
            : { email: email.trim(), ...(step === "verify" && !resend ? { code, password } : {}) },
        ),
      });
      if (response.status === 401) return window.location.replace("/login");
      if (!response.ok) return issue((await response.json()).error);
      if (userId) return window.location.replace("/");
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
                label="設定密碼（至少 12 個字元）"
                ref={second}
                type="password"
                revealable
                autoComplete="new-password"
                maxLength={256}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </>
          )}
          {step === "done" && <Text>信箱已驗證。核准後，請用電子郵件和密碼登入，設定用戶名。</Text>}
          {step === "setup" && (
            <>
              <TextField
                label="用戶名"
                ref={first}
                autoComplete="username"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Text muted small>
                3 至 24 個字，可用文字、數字、底線或連字號，不分大小寫。設定後可用來登入。
              </Text>
              <TextField
                label="年齡"
                ref={second}
                inputMode="numeric"
                maxLength={3}
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
              <Select
                label="性別"
                value={gender}
                options={genders.map((value) => ({ label: value, value }))}
                onChange={(v) => setGender(v ?? "")}
              />
            </>
          )}
          {resent && <Alert tone="success">已重新申請驗證碼，請使用最新一封信的驗證碼。</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}
          {step !== "done" && (
            <Button fullWidth size="lg" type="submit" disabled={busy}>
              {busy
                ? "處理中"
                : step === "setup"
                  ? "儲存並進入總覽"
                  : step === "email"
                    ? "寄送驗證碼"
                    : "驗證並申請加入"}
            </Button>
          )}
          {step === "verify" && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => submit(true)}>
              重寄驗證碼
            </Button>
          )}
          {userId ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                if ((await fetch("/api/session", { method: "DELETE" })).ok)
                  window.location.replace("/login");
              }}
            >
              登出
            </Button>
          ) : (
            <Link href="/login">返回登入</Link>
          )}
        </Stack>
      </Form>
    </LoginScreen>
  );
}
