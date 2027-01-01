import { cookies } from "next/headers";
import { identity } from "@/server/auth/session";
import { readTheme } from "@/features/workspace/appearance";
import { navigation } from "@/features/workspace/navigation";
import { Welcome } from "./welcome";

export const metadata = { title: "Hearth | 一家人的日常" };

export default async function WelcomePage() {
  const session = await identity();
  const theme = readTheme((await cookies()).get("hearth-theme")?.value);
  const memberLinks = session
    ? navigation("zh-Hant", session.user.role).map(({ href, label }) => ({ href, label }))
    : undefined;
  return <Welcome initialTheme={theme} memberLinks={memberLinks} />;
}
