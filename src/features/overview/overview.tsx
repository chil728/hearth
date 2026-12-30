"use client";

import { overviewModules } from "@/domain/boards";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button, ConfirmDialog, useBoardEditor,
  Stack,
  HouseholdDashboard,
  WorkspaceShell,
  PageStatus,
  SegmentedControl,
} from "@/components/ui";
import { navigation } from "@/features/workspace/navigation";
import { demoLedger } from "./demo-ledger";
import { useClock, useWorkspace } from "@/features/workspace/use-workspace";
import { initialSettingsAccountingPrefs } from "@/features/workspace/defaults";

export function Overview({ demo }: { demo: boolean }) {
  const [moving,setMoving]=useState(false);
  const router = useRouter();
  const state = useWorkspace();
  const board = useBoardEditor(
    overviewModules,
    state.preferences?.overviewLayout,
    async (overviewLayout) => state.savePrefs?.({ overviewLayout }) ?? false,
  );
  const clock = useClock(state.data?.home.timezone);
  if (state.error)
    return <PageStatus title="無法載入總覽" message="請檢查網路連線後再試一次。" />;
  if (!state.data || !clock) return <PageStatus title="正在載入總覽" />;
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
      title={state.preferences.language === "en" ? "Overview" : "總覽"}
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
      {state.legacy && <Button variant="outline" onClick={()=>setMoving(true)}>匯入此瀏覽器的舊紀錄</Button>}
      <ConfirmDialog open={moving} title="匯入舊紀錄" message="將此帳號在這個瀏覽器的收支與行程存到個人帳號，成功後移除瀏覽器內的舊副本。" confirmLabel="匯入" onClose={()=>setMoving(false)} onConfirm={async()=>{if(await state.importLegacy()){setMoving(false);state.notify("已匯入舊紀錄。", "success");}}}/>
      {demo ? (
        <HouseholdDashboard
          key={clock.date}
          {...shared}
          entries={demoLedger(clock.date)}
          preferences={initialSettingsAccountingPrefs}
          onNotify={state.notify}
          demo
        />
      ) : (
        <HouseholdDashboard
          {...shared}
          key={accounting.currency}
          entries={entries}
          onEntriesChange={saveEntries}
          preferences={accounting}
          onNotify={state.notify}
        />
      )}
      {state.toast}
    </WorkspaceShell>
  );
}
