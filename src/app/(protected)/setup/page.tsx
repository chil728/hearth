import { cookies } from "next/headers";
import { readTheme } from "@/features/workspace/appearance";
import { redirect } from "next/navigation";
import { accountSession } from "@/server/auth/session";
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
      key={who.user._id}
      initialTheme={readTheme((await cookies()).get("hearth-theme")?.value)}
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
      initialPreferences={who.user.preferences}
    />
  );
}
