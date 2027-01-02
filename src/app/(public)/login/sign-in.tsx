"use client";

import { LoginScreen, type Theme } from "@/components/ui";
import { startGoogle } from "@/features/auth/google";
import { rememberAppearance } from "@/features/workspace/appearance";

export function SignIn({ initialTheme, googleFailed, googleAvailable }: {
  initialTheme: Theme;
  googleFailed: boolean;
  googleAvailable: boolean;
}) {
  return (
    <LoginScreen
      initialTheme={initialTheme}
      onThemeChange={(theme) => rememberAppearance(theme)}
      registrationHref="/register"
      redirectOnSuccess
      initialError={googleFailed ? "Google 登入未完成。請先用密碼登入，再到「帳號與安全」確認綁定。" : undefined}
      showGoogleSignIn={googleAvailable}
      onGoogleSignIn={async () => {
        try {
          await startGoogle();
        } catch (error) {
          if (error instanceof TypeError || error instanceof SyntaxError) {
            throw new Error("無法連線至 Google，請重試或用密碼登入。");
          }
          throw error;
        }
      }}
      showPasswordReset={false}
      onAuthenticate={async (credentials) => {
        let response: Response;
        try {
          response = await fetch("/api/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(credentials),
            signal: AbortSignal.timeout(20000),
          });
        } catch {
          throw new Error("無法確認登入結果，請檢查連線後再試。");
        }
        const payload = await response.json().catch(() => null);
        if (!response.ok || !["/", "/setup"].includes(payload?.next)) {
          throw new Error(payload?.error || "登入服務暫時無法使用，請稍後再試。");
        }
        window.location.replace(payload.next);
      }}
    />
  );
}
