"use client";

import { useEffect } from "react";
import {
  CalendarWorkspace,
  CalendarPreferenceEditor,
  WorkspaceShell,
  PageStatus,
} from "@/components/ui";
import { calendarCategories } from "@/features/workspace/defaults";
import { navigation } from "@/features/workspace/navigation";
import { useClock, useWorkspace } from "@/features/workspace/use-workspace";

export function CalendarView({ initialDate, create }: { initialDate?: string; create: boolean }) {
  const state = useWorkspace("calendar");
  const clock = useClock(state.data?.home.timezone);
  useEffect(() => {
    if (create && state.data) {
      const url = new URL(location.href);
      url.searchParams.delete("new");
      window.history.replaceState(null, "", url);
    }
  }, [create, state.data]);
  if (state.error) return <PageStatus title="無法載入行事曆" message="請檢查網路連線後再試一次。" />;
  if (!state.data || !clock) return <PageStatus title="正在載入行事曆" skeleton="calendar" />;
  const { events, saveEvents, members, profile, calendar: preferences, savePrefs } = state;

  return (
    <>
      <WorkspaceShell
        {...state.shell}
        items={navigation(state.preferences.language, state.profile.role)}
        current="/calendar"
        surface="split"
        title={state.preferences.language === "en" ? "Calendar" : "行事曆"}
        subtitle="只有你能查看行程"
        actions={
          <CalendarPreferenceEditor
            value={preferences}
            today={clock.date}
            language={state.preferences.language}
            timeFormat={state.preferences.timeFormat}
            onSave={(calendar) => savePrefs({ calendar }, { silent: true })}
          />
        }
      >
        <CalendarWorkspace
          defaultDate={clock.date}
          initialDate={initialDate}
          initialCreate={create}
          timeZone={state.home.timezone}
          timeFormat={state.preferences.timeFormat}
          locale={state.preferences.language === "en" ? "en-US" : "zh-TW"}
          display={state.preferences}
          onDisplayChange={savePrefs}
          currentTime={clock.time}
          categories={calendarCategories}
          participants={members}
          currentParticipantId={profile.id}
          events={events}
          onEventsChange={saveEvents}
          recordError={state.recordError}
          recordUnconfirmed={state.recordUnconfirmed}
          preferences={preferences}
          onNotify={state.notify}
        />
      </WorkspaceShell>
      {state.toast}
    </>
  );
}
