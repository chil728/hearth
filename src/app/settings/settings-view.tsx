"use client";

import { useState } from "react";
import {
  InsetShell,
  InsetSidebarTrigger,
  Navbar,
  SearchField,
  SettingsWorkspace,
  type InsetShellLanguage,
  type InsetShellScale,
  type InsetShellUser,
  type InsetSidebarMode,
  type SettingsSectionId,
  type Theme,
} from "@/components/ui";
import { calendarNavItems } from "../calendar/data";
import {
  initialSettingsAccountingPrefs,
  initialSettingsCalendarPrefs,
  initialSettingsHousehold,
  initialSettingsMembers,
  initialSettingsProfile,
  initialSettingsSessions,
} from "./data";

export function SettingsView({ initialSection = "profile" }: { initialSection?: SettingsSectionId }) {
  const [section, setSection] = useState<SettingsSectionId>(initialSection);
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<Theme>("system");
  const [scale, setScale] = useState<InsetShellScale>("md");
  const [language, setLanguage] = useState<InsetShellLanguage>("zh-Hant");
  const [sidebarMode, setSidebarMode] = useState<InsetSidebarMode>("expanded");
  const [spaceName, setSpaceName] = useState(initialSettingsHousehold.name);
  const [user, setUser] = useState<InsetShellUser>({
    name: initialSettingsProfile.name,
    role: initialSettingsProfile.role,
    src: initialSettingsProfile.src,
  });

  return (
    <InsetShell
      brand="Hearth"
      spaceName={spaceName}
      homeHref="/"
      loginHref="/login"
      navLabel="工作區導覽"
      navGroupLabel="工作區"
      items={calendarNavItems}
      current="/settings"
      user={user}
      theme={theme}
      onThemeChange={setTheme}
      scale={scale}
      onScaleChange={setScale}
      language={language}
      onLanguageChange={setLanguage}
      mode={sidebarMode}
      onModeChange={setSidebarMode}
      onProfileClick={() => {
        setQuery("");
        setSection("profile");
      }}
      onSettingsClick={() => {
        setQuery("");
        setSection("household");
      }}
      surface="split"
      navbar={
        <Navbar
          variant="plain"
          leading={<InsetSidebarTrigger />}
          title="設定"
          search={
            <SearchField
              label="搜尋設定"
              size="sm"
              shortcut
              value={query}
              onChange={setQuery}
            />
          }
        />
      }
    >
      <SettingsWorkspace
        section={section}
        onSectionChange={setSection}
        profile={initialSettingsProfile}
        household={initialSettingsHousehold}
        members={initialSettingsMembers}
        calendarPrefs={initialSettingsCalendarPrefs}
        accountingPrefs={initialSettingsAccountingPrefs}
        sessions={initialSettingsSessions}
        theme={theme}
        onThemeChange={setTheme}
        scale={scale}
        onScaleChange={setScale}
        language={language}
        onLanguageChange={setLanguage}
        sidebarMode={sidebarMode}
        onSidebarModeChange={setSidebarMode}
        query={query}
        onQueryChange={setQuery}
        onProfileSave={(saved) =>
          setUser({
            name: saved.name,
            role: saved.role,
            src: saved.src,
          })
        }
        onHouseholdSave={(saved) => setSpaceName(saved.name)}
      />
    </InsetShell>
  );
}
