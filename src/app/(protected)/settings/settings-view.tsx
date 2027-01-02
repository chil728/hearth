"use client";

import { startGoogle } from "@/features/auth/google";
import { useRef, useState } from "react";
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
  const firstResult = useRef<HTMLButtonElement>(null);
  const state = useWorkspace("settings");
  const clock = useClock(state.data?.home.timezone);
  if (state.error)
    return <PageStatus title="無法載入設定" message="請檢查網路連線後再試一次。" />;
  if (!state.data) return <PageStatus title="正在載入設定" skeleton="profile" />;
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
        <SearchField
          label="搜尋設定"
          size="sm"
          shortcut
          value={query}
          onChange={setQuery}
          onSubmit={() => firstResult.current?.click()}
        />
      }
    >
      <SettingsWorkspace
        key={profile.id}
        firstSearchResultRef={firstResult}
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
        onThemeChange={(theme) => savePrefs({ theme }, { silent: true })}
        scale={shell.scale}
        onScaleChange={(scale) => savePrefs({ scale }, { silent: true })}
        language={shell.language}
        onLanguageChange={(language) => savePrefs({ language }, { silent: true })}
        sidebarMode={shell.mode}
        onSidebarModeChange={(mode) => savePrefs({ mode }, { silent: true })}
        query={query}
        onQueryChange={setQuery}
        onNotify={state.notify}
        accountActions={{
          preferences,
          details: data.details,
          applications: data.applications,
          review: (id, approve, onError) =>
            save({ type: "review", id, approve }, { silent: true, onError }),
          googleLinked: data.googleLinked,
          googleFailed: params.get("google") === "failed",
          linkGoogle: () => startGoogle(true),
          save: async ({ profile, home, calendar, accounting, details }) => {
            // Each write has its own outcome. Keep the version from the submitted
            // snapshot even if a previous write triggers a refresh in between.
            const errors = new Set<string>();
            const feedback = { silent: true, onError: (message: string) => errors.add(message) };
            const savedHome = home
              ? await save({ type: "home", home, version: data.homeVersion }, feedback)
              : undefined;
            const savedPreferences = calendar || accounting
              ? await savePrefs({
                  ...(calendar ? { calendar } : {}),
                  ...(accounting ? { accounting } : {}),
                }, feedback)
              : undefined;
            const userProfile = profile
              ? {
                  name: profile.name,
                  email: profile.email,
                  phone: profile.phone,
                  note: profile.note,
                  src: profile.src,
                }
              : undefined;
            const savedUser = userProfile || details
              ? await save({
                  type: "user",
                  version: data.version,
                  ...(userProfile ? { profile: userProfile } : {}),
                  ...(details ? { details } : {}),
                }, feedback)
              : undefined;
            return {
              home: savedHome,
              preferences: savedPreferences,
              user: savedUser,
              message: [...errors].join(" "),
            };
          },
          add: (name, email, password, onError) =>
            save({ type: "addMember", name, email, password }, { silent: true, onError }),
          remove: (id) => save({ type: "removeMember", id }),
          password: (current, password, onError) =>
            save({ type: "password", current, password }, { silent: true, onError }),
          revoke: (id) => save({ type: "revoke", id }),
          timeFormat: (timeFormat) => savePrefs({ timeFormat }, { silent: true }),
        }}
      />
      {state.toast}
    </WorkspaceShell>
  );
}
