"use client";
import { rememberAppearance } from "../appearance";
import { LoginScreen, type Theme } from "@/components/ui";

export function SignIn({ initialTheme }: { initialTheme: Theme }) {
  return (
    <LoginScreen
      initialTheme={initialTheme}
      onThemeChange={(theme) => rememberAppearance(theme)}
      brand="Hearth"
      title="家庭成員登入"
      showGoogleSignIn={false}
      showPasswordReset={false}
      successMessage="已登入，正在開啟家庭總覽。"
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
        if (!response.ok) throw new Error((await response.json()).error);
        window.location.replace("/");
      }}
    />
  );
}
