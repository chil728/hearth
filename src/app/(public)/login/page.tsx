import type { Metadata } from "next";
import { cookies } from "next/headers";
import { readTheme } from "@/features/workspace/appearance";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "登入 | Hearth" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <SignIn
      googleFailed={(await searchParams).google === "failed"}
      googleAvailable={Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)}
      initialTheme={readTheme((await cookies()).get("hearth-theme")?.value)}
    />
  );
}
