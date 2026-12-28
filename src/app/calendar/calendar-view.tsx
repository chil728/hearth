"use client";

import { useEffect } from "react";
import {
  CalendarWorkspace,
  Grid,
  WorkspaceShell,
  PageStatus,
  Popover,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  useToast,
} from "@/components/ui";
import { calendarCategories, navigation } from "./data";

import { useClock, useHousehold } from "../household";

const startHourOptions = [
  { value: "0", label: "00:00" },
  { value: "5", label: "05:00" },
  { value: "6", label: "06:00" },
  { value: "7", label: "07:00" },
  { value: "8", label: "08:00" },
  { value: "9", label: "09:00" },
  { value: "10", label: "10:00" },
] as const;

const endHourOptions = [
  { value: "17", label: "17:00" },
  { value: "18", label: "18:00" },
  { value: "19", label: "19:00" },
  { value: "20", label: "20:00" },
  { value: "21", label: "21:00" },
  { value: "22", label: "22:00" },
  { value: "23", label: "23:00" },
] as const;

const weekStartOptions = [
  { value: "sun", label: "週日" },
  { value: "mon", label: "週一" },
] as const;

const densityOptions = [
  { value: "compact", label: "精簡" },
  { value: "comfortable", label: "標準" },
] as const;

export function CalendarView({ initialDate, create }: { initialDate?: string; create: boolean }) {
  const state = useHousehold("calendar");
  const clock = useClock(state.data?.home.timezone);
  useEffect(() => {
    if (create && state.data) {
      const url = new URL(location.href);
      url.searchParams.delete("new");
      window.history.replaceState(null, "", url);
    }
  }, [create, state.data]);
  const { notify, toast } = useToast();
  if (state.error)
    return <PageStatus title="無法載入行事曆" message="請檢查網路連線與瀏覽器儲存空間，再重新載入。" />;
  if (!state.data || !clock) return <PageStatus title="正在載入行事曆" />;
  const { events, saveEvents, members, profile, calendar: preferences, savePrefs } = state;

  function setPreferences(update: (prev: typeof preferences) => typeof preferences) {
    return savePrefs({ calendar: update(preferences) });
  }
  function updateStartHour(next: string | null) {
    if (!next) return;
    const hour = Number(next);
    if (Number.isNaN(hour)) return;
    setPreferences((prev) => ({
      ...prev,
      startHour: hour,
      endHour: prev.endHour <= hour ? Math.min(23, hour + 1) : prev.endHour,
    }));
  }

  function updateEndHour(next: string | null) {
    if (!next) return;
    const hour = Number(next);
    if (Number.isNaN(hour)) return;
    setPreferences((prev) => ({
      ...prev,
      endHour: hour,
      startHour: prev.startHour >= hour ? Math.max(0, hour - 1) : prev.startHour,
    }));
  }

  return (
    <>
      <WorkspaceShell
        {...state.shell}
        items={navigation(state.preferences.language, state.profile.role)}
        current="/calendar"
        surface="split"
        title={state.preferences.language === "en" ? "Calendar" : "行事曆"}
        subtitle="行程只儲存在此瀏覽器"
        actions={
          <Popover
            label="行事曆偏好設定"
            icon="settings-outline"
            iconOnly
            variant="ghost"
            size="sm"
            wide
          >
            <Stack gap={16}>
              <Text>行事曆偏好設定</Text>

              <Stack gap={8}>
                <Grid columns={2} gap={12}>
                  <Select
                    label="開始時間"
                    size="sm"
                    value={String(preferences.startHour)}
                    options={startHourOptions}
                    onChange={updateStartHour}
                  />
                  <Select
                    label="結束時間"
                    size="sm"
                    value={String(preferences.endHour)}
                    options={endHourOptions}
                    onChange={updateEndHour}
                  />
                </Grid>
              </Stack>

              <Stack direction="row" justify="space-between" align="center" gap={12}>
                <Text muted small>
                  每週起始日
                </Text>
                <SegmentedControl
                  label="每週起始日"
                  size="sm"
                  options={weekStartOptions}
                  value={preferences.weekStart}
                  onChange={(weekStart) => {
                    setPreferences((prev) => ({ ...prev, weekStart }));
                  }}
                />
              </Stack>

              <Stack direction="row" justify="space-between" align="center" gap={12}>
                <Text muted small>
                  時間格密度
                </Text>
                <SegmentedControl
                  label="時間格密度"
                  size="sm"
                  options={densityOptions}
                  value={preferences.density}
                  onChange={(density) => {
                    setPreferences((prev) => ({ ...prev, density }));
                  }}
                />
              </Stack>

              <Switch
                label="顯示週末"
                size="sm"
                checked={preferences.showWeekends}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setPreferences((prev) => ({
                    ...prev,
                    showWeekends: checked,
                  }));
                }}
              />
            </Stack>
          </Popover>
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
          preferences={preferences}
          onNotify={notify}
        />
      </WorkspaceShell>
      {state.toast}
      {toast}
    </>
  );
}
