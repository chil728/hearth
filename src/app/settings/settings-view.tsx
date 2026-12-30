"use client";

import { startGoogle } from "@/features/auth/google";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  WorkspaceShell,
  PageStatus,
  SearchField,
  SettingsWorkspace,
  type SettingsSectionId,
} from "@/components/ui";
import { useClock, useWorkspace } from "@/features/workspace/use-workspace";
import { navigation } from "@/features/workspace/navigation";

const sections: SettingsSectionId[] = ["profile", "appearance", "security", "household", "calendar", "accounting"];

export function SettingsView() {
  const params = useSearchParams();
  const section = sections.find((id) => id === params.get("section")) ?? "profile";
  const [query, setQuery] = useState("");
  const state = useWorkspace("settings");
  const clock = useClock(state.data?.home.timezone);
  if (state.error)
    return <PageStatus title="無法載入設定" message="請檢查網路連線後再試一次。" />;
  if (!state.data) return <PageStatus title="正在載入設定" />;
  const { shell, profile, home, members, preferences, save, savePrefs, data } = state;
  function selectSection(next: SettingsSectionId, tab?: string) {
    const search = new URLSearchParams();
    if (next !== "profile") search.set("section", next);
    if (tab) search.set("tab", tab);
    const path = search.size ? `/settings?${search}` : "/settings";
    if (path !== window.location.pathname + window.location.search) {
      window.history.pushState(null, "", path);
    }
  }
  return (
    <WorkspaceShell
      {...shell}
      items={navigation(preferences.language, profile.role)}
      current="/settings"
      onProfileClick={() => {
        setQuery("");
        selectSection("profile");
      }}
      onSettingsClick={() => {
        setQuery("");
        selectSection("profile");
      }}
      surface="split"
      title={preferences.language === "en" ? "Settings" : "設定"}
      search={
        <SearchField label="搜尋設定" size="sm" shortcut value={query} onChange={setQuery} />
      }
    >
      <SettingsWorkspace
        today={clock?.date}
        time={clock?.time}
        tab={params.get("tab") ?? ""}
        settingsWidth={preferences.settingsWidth}
        onSettingsWidthChange={(settingsWidth) => savePrefs({ settingsWidth })}
        section={section}
        onSectionChange={selectSection}
        profile={profile}
        household={home}
        members={members}
        calendarPrefs={state.calendar}
        accountingPrefs={state.accounting}
        sessions={data.sessions}
        twoFactorEnabled={false}
        timeFormat={preferences.timeFormat}
        theme={shell.theme}
        onThemeChange={shell.onThemeChange}
        scale={shell.scale}
        onScaleChange={shell.onScaleChange}
        language={shell.language}
        onLanguageChange={shell.onLanguageChange}
        sidebarMode={shell.mode}
        onSidebarModeChange={shell.onModeChange}
        query={query}
        onQueryChange={setQuery}
        onNotify={state.notify}
        accountActions={{
          preferences,
          details:data.details,
          applications:data.applications,
          review:(id,approve)=>save({type:"review",id,approve}),
          googleLinked:data.googleLinked,
          googleFailed:params.get("google")==="failed",
          linkGoogle:()=>startGoogle(true),
          save: async ({ profile, home, calendar, accounting, details }) => {
            if (home && !(await save({ type: "home", home, version: data.homeVersion })))
              return false;
            if (
              (calendar || accounting) &&
              !(await savePrefs({
                ...(calendar ? { calendar } : {}),
                ...(accounting ? { accounting } : {}),
              }))
            )
              return false;
            if (!profile && !details) return true;
            const userProfile = profile
              ? {
                  name: profile.name,
                  email: profile.email,
                  phone: profile.phone,
                  note: profile.note,
                  src: profile.src,
                }
              : undefined;
            return save({
              type: "user",
              version: data.version,
              ...(userProfile ? { profile: userProfile } : {}),
              ...(details ? { details } : {}),
            });
          },
          add: (name, email, password) => save({ type: "addMember", name, email, password }),
          remove: (id) => save({ type: "removeMember", id }),
          password: (current, password) => save({ type: "password", current, password }),
          revoke: (id) => save({ type: "revoke", id }),
          timeFormat: (timeFormat) => savePrefs({ timeFormat }),
        }}
      />
      {state.toast}
    </WorkspaceShell>
  );
}
