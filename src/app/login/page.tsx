import type { Metadata } from "next";
import { LoginScreen } from "@/components/ui";

export const metadata: Metadata = {
  title: "登入 | 家庭平台",
};

export default function LoginPage() {
  return <LoginScreen homeHref="/" successHref="/calendar" successLinkLabel="前往行事曆" />;
}
