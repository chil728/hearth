import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readTheme } from "../appearance";
import { accountSession } from "@/server/auth";
import { SetupFlow } from "./setup-flow";

export const metadata = { title: "帳號設定 | Hearth" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; google?: string }>;
}) {
  const who = await accountSession();
  if (!who) redirect("/login");
  const isAdmin = who.user.role === "管理員";
  const completed = Boolean(who.user.details && !who.user.mustChangePassword);
  if (completed && !isAdmin) redirect("/");
  const params = await searchParams;
  const googleAvailable = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return (
    <SetupFlow
      userId={who.user._id}
      email={who.user.profile.email}
      mustChangePassword={Boolean(who.user.mustChangePassword)}
      hasDetails={Boolean(who.user.details)}
      previewMode={completed && isAdmin}
      initialUsername={who.user.details?.username}
      initialAge={who.user.details?.age}
      initialGender={who.user.details?.gender}
      googleLinked={Boolean(who.user.googleId)}
      googleAvailable={googleAvailable}
      initialStep={params.step}
      googleStatus={
        params.google === "linked" || params.google === "failed" ? params.google : undefined
      }
      initialTheme={readTheme((await cookies()).get("hearth-theme")?.value)}
      initialPreferences={who.user.preferences}
    />
  );
}
