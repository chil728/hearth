"use client";

import { overviewModules } from "@/domain/boards";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  ConfirmDialog,
  useBoardEditor,
  HouseholdDashboard,
  type LedgerEntry,
  WorkspaceShell,
  PageStatus,
} from "@/components/ui";
import { navigation } from "@/features/workspace/navigation";
import { demoLedger } from "./demo-ledger";
import { useClock, useWorkspace } from "@/features/workspace/use-workspace";
import { calendarCategories } from "@/features/workspace/defaults";

export function Overview({ demo }: { demo: boolean }) {
  const [moving, setMoving] = useState(false);
  const [sample, setSample] = useState<LedgerEntry[]>();
  useEffect(() => {
    if (!demo) setSample(undefined);
  }, [demo]);
  const router = useRouter();
  const state = useWorkspace();
  const board = useBoardEditor(
    overviewModules,
    state.preferences?.overviewLayout,
    async (overviewLayout) => state.savePrefs?.({ overviewLayout }) ?? false,
    state.shell?.draftScope,
  );
  const clock = useClock(state.data?.home.timezone);
  if (state.error) return <PageStatus title="無法載入總覽" message="請檢查網路連線後再試一次。" />;
  if (!state.data || !clock) return <PageStatus title="正在載入總覽" skeleton="summary" />;
  const { events, members, entries, saveEntries, accounting } = state;
  const colors: Record<string, string | undefined> = state.preferences.colors;
  const shared = {
    editorLayout: board,
    today: clock.date,
    time: clock.time,
    events,
    categories: calendarCategories.map((category) => ({
      ...category,
      color: colors[category.id] ?? category.color,
    })),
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
      actions={board.actions}
      focused={board.editing}
    >
      {state.legacy && !board.editing && (
        <Button variant="outline" onClick={() => setMoving(true)}>
          匯入此瀏覽器的舊紀錄
        </Button>
      )}
      <ConfirmDialog
        open={moving}
        title="匯入舊紀錄"
        message="將此帳號在這個瀏覽器的收支與行程存到個人帳號，成功後移除瀏覽器內的舊副本。"
        confirmLabel="匯入"
        tone="info"
        onClose={() => setMoving(false)}
        onConfirm={async () => {
          if (await state.importLegacy()) {
            setMoving(false);
            state.notify("已匯入舊紀錄。", "success");
          }
        }}
      />
      <HouseholdDashboard
        {...shared}
        entries={demo ? (sample ?? demoLedger(clock.date)) : entries}
        preferences={accounting}
        onNotify={state.notify}
        onEntriesChange={
          demo
            ? (rows) => {
                setSample(rows);
                return true;
              }
            : saveEntries
        }
        recordUnconfirmed={!demo && state.recordUnconfirmed}
        recordError={demo ? undefined : state.recordError}
        demo={demo}
      />
      {state.toast}
    </WorkspaceShell>
  );
}
