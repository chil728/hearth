"use client";

import { overviewModules } from "@/boards";
import { useRouter } from "next/navigation";
import {
  useBoardEditor,
  Stack,
  HouseholdDashboard,
  WorkspaceShell,
  PageStatus,
  SegmentedControl,
} from "@/components/ui";
import { navigation } from "./calendar/data";
import { demoLedger } from "./demo-ledger";
import { useClock, useHousehold } from "./household";
import { initialSettingsAccountingPrefs } from "./settings/data";

export function Overview({ demo }: { demo: boolean }) {
  const router = useRouter();
  const state = useHousehold();
  const board = useBoardEditor(
    overviewModules,
    state.preferences?.overviewLayout,
    async (overviewLayout) => state.savePrefs?.({ overviewLayout }) ?? false,
  );
  const clock = useClock(state.data?.home.timezone);
  if (state.error)
    return <PageStatus title="無法載入家庭總覽" message="請檢查網路連線與瀏覽器儲存空間，再重新載入。" />;
  if (!state.data || !clock) return <PageStatus title="正在載入家庭總覽" />;
  const { events, members, entries, saveEntries, accounting } = state;
  const shared = {
    editorLayout: board,
    today: clock.date,
    time: clock.time,
    events,
    participants: members,
    weekStart: state.calendar.weekStart,
    timeFormat: state.preferences.timeFormat,
    language: state.preferences.language,
    period: state.preferences.period,
    plot: state.preferences.plot,
    onPeriodChange: (period: typeof state.preferences.period) => state.savePrefs({ period }),
    onPlotChange: (plot: typeof state.preferences.plot) => state.savePrefs({ plot }),
    onDemoChange: (show: boolean) => router.replace(show ? "/?demo=1" : "/", { scroll: false }),
  };
  return (
    <WorkspaceShell
      {...state.shell}
      current="/"
      items={navigation(state.preferences.language, state.profile.role)}
      title={state.preferences.language === "en" ? "Overview" : "家庭總覽"}
      actions={
        <Stack direction="row" gap={8} align="center">
          {board.actions}
          {!board.editing && (
            <SegmentedControl
              size="sm"
              label="帳本"
              options={[
                { value: "personal", label: "我的帳本" },
                { value: "demo", label: "示範帳本" },
              ]}
              value={demo ? "demo" : "personal"}
              onChange={(value) => shared.onDemoChange(value === "demo")}
            />
          )}
        </Stack>
      }
    >
      {demo ? (
        <HouseholdDashboard
          key={clock.date}
          {...shared}
          entries={demoLedger(clock.date)}
          preferences={initialSettingsAccountingPrefs}
          demo
        />
      ) : (
        <HouseholdDashboard
          {...shared}
          key={accounting.currency}
          entries={entries}
          onEntriesChange={saveEntries}
          preferences={accounting}
        />
      )}
      {state.toast}
    </WorkspaceShell>
  );
}
