import { cookies } from "next/headers";
import { readTheme } from "../appearance";
import { AccountForm } from "../account-form";
import { accountSession } from "@/server/auth";
import { redirect } from "next/navigation";

export const metadata = { title: "設定基本資料 | Hearth" };
export default async function Page() {
  const who = await accountSession();
  if (!who) redirect("/login");
  if (who.user.details) redirect("/");
  return (
    <AccountForm
      userId={who.user._id}
      initialTheme={readTheme((await cookies()).get("hearth-theme")?.value)}
    />
  );
}
