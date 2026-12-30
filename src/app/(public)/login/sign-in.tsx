"use client";
import { startGoogle } from "@/features/auth/google";
import { rememberAppearance } from "@/features/workspace/appearance";
import { LoginScreen, type Theme } from "@/components/ui";

export function SignIn({ initialTheme,googleFailed }: { initialTheme: Theme;googleFailed:boolean }) {
  return (
    <LoginScreen
      initialTheme={initialTheme}
      onThemeChange={(theme) => rememberAppearance(theme)}
      brand="Hearth"
      title="登入"
      registrationHref="/register"
      initialError={googleFailed ? "Google 登入未完成。首次使用請先以密碼登入，在安全性設定綁定 Google。" : undefined}
      onGoogleSignIn={()=>startGoogle()}
      showPasswordReset={false}
      successMessage="已登入，正在開啟總覽。"
      onAuthenticate={async (credentials) => {
        let response: Response;
        try {
          response = await fetch("/api/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(credentials),
          });
        } catch {
          throw new Error("無法連線，請稍後再試。");
        }
        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          throw new Error(payload?.error || "登入服務暫時無法使用，請稍後再試。");
        }
        window.location.replace((await response.json()).next);
      }}
    />
  );
}
