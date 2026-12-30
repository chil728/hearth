import { cookies } from "next/headers";
import { readTheme } from "@/features/workspace/appearance";
import { AccountForm } from "./account-form";

export const metadata = { title: "註冊帳號 | Hearth" };
export default async function Page() {
  return <AccountForm initialTheme={readTheme((await cookies()).get("hearth-theme")?.value)} />;
}
