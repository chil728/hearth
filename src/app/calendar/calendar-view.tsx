"use client";

import { useState } from "react";
import {
  CalendarWorkspace,
  Grid,
  InsetShell,
  InsetSidebarTrigger,
  Navbar,
  NotificationList,
  Popover,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  useToast,
  type CalendarPreferences,
  type InsetSidebarMode,
  type NotificationItem,
  type Theme,
} from "@/components/ui";
import {
  calendarCategories,
  calendarNavItems,
  calendarParticipants,
  calendarUser,
  initialCalendarEvents,
} from "./data";

const initialNotifications: readonly NotificationItem[] = [
  {
    id: "picnic",
    title: "家庭野餐即將開始",
    timeAgo: "5 分鐘前",
    description: "今日 09:30 於河濱公園草坪區，記得攜帶野餐墊、保溫水壺與餐盒。",
    unread: true,
  },
  {
    id: "dinner",
    title: "家庭聚餐與年終行程討論",
    timeAgo: "38 分鐘前",
    description: "小安更新了今日 18:00 家中餐廳備註，請確認過年返鄉車票與圍爐菜單分工。",
    unread: true,
  },
  {
    id: "dentist",
    title: "牙科定期檢查提醒",
    timeAgo: "2 小時前",
    description: "12/15 15:00 光華牙醫診所，出門前記得攜帶健保卡與預約單。",
    unread: true,
  },
  {
    id: "birthday",
    title: "外婆生日準備提醒",
    timeAgo: "昨天",
    description: "12/16 全天活動，提醒提前預訂水果蛋糕並確認聚會時間。",
    unread: false,
  },
  {
    id: "piano",
    title: "鋼琴練習與接送已排程",
    timeAgo: "3 天前",
    description: "12/17 16:30 社區音樂教室，每週例行行程由林家豪與小晴共同參與。",
    unread: false,
  },
];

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

const themeLabels: Record<Theme, string> = {
  light: "淺色",
  system: "跟隨系統",
  dark: "深色",
};

const sidebarModeLabels: Record<InsetSidebarMode, string> = {
  expanded: "展開",
  icon: "圖示列",
  hidden: "隱藏",
};

export function CalendarView() {
  const { notify, toast } = useToast();
  const [notifications, setNotifications] = useState<readonly NotificationItem[]>(
    () => initialNotifications,
  );
  const [preferences, setPreferences] = useState<CalendarPreferences>({
    startHour: 7,
    endHour: 21,
    weekStart: "sun",
    showWeekends: true,
    density: "comfortable",
  });

  function updateStartHour(next: string | null) {
    if (!next) return;
    const hour = Number(next);
    if (Number.isNaN(hour)) return;
    setPreferences((prev) => ({
      ...prev,
      startHour: hour,
      endHour: prev.endHour <= hour ? Math.min(23, hour + 1) : prev.endHour,
    }));
    notify(`開始時間已調整為 ${String(hour).padStart(2, "0")}:00`, "success");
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
    notify(`結束時間已調整為 ${String(hour).padStart(2, "0")}:00`, "success");
  }

  function markNotificationRead(id: string) {
    const target = notifications.find((item) => item.id === id);
    if (!target?.unread) return;
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item)),
    );
    notify(`已將「${target.title}」標示為已讀`, "info");
  }

  function dismissNotification(id: string) {
    const index = notifications.findIndex((item) => item.id === id);
    const target = index >= 0 ? notifications[index] : null;
    if (!target) return;
    setNotifications((prev) => prev.filter((item) => item.id !== id));
    notify(`已移除「${target.title}」`, {
      tone: "info",
      duration: 6000,
      action: {
        label: "復原",
        onClick: () => {
          setNotifications((prev) => {
            if (prev.some((item) => item.id === target.id)) return prev;
            const next = [...prev];
            next.splice(Math.min(index, next.length), 0, target);
            return next;
          });
          notify(`已復原「${target.title}」`, "success");
        },
      },
    });
  }

  function markAllNotificationsRead() {
    const previous = notifications;
    if (!previous.some((item) => item.unread)) return;
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
    notify("已將全部通知標示為已讀", {
      tone: "success",
      duration: 6000,
      action: {
        label: "復原",
        onClick: () => {
          setNotifications(previous);
          notify("已復原未讀狀態", "info");
        },
      },
    });
  }

  function clearReadNotifications() {
    const previous = notifications;
    if (!previous.some((item) => !item.unread)) return;
    setNotifications((prev) => prev.filter((item) => item.unread));
    notify("已清除已讀通知", {
      tone: "info",
      duration: 6000,
      action: {
        label: "復原",
        onClick: () => {
          setNotifications(previous);
          notify("已復原已讀通知", "success");
        },
      },
    });
  }

  return (
    <>
      <InsetShell
        brand="Hearth"
        spaceName="林家共享空間"
        homeHref="/"
        loginHref="/login"
        profileHref="/settings?section=profile"
        settingsHref="/settings"
        navLabel="工作區導覽"
        navGroupLabel="工作區"
        items={calendarNavItems}
        current="/calendar"
        user={calendarUser}
        surface="split"
        onThemeChange={(next) => notify(`外觀已切換為${themeLabels[next]}`, "info")}
        onLanguageChange={(next) =>
          notify(`語言已切換為${next === "zh-Hant" ? "中文" : "English"}`, "info")
        }
        onModeChange={(next) => notify(`側欄已切換為${sidebarModeLabels[next]}`, "info")}
        navbar={
          <Navbar
            variant="plain"
            leading={<InsetSidebarTrigger />}
            title="行事曆"
            actions={
              <>
                <Popover
                  label="通知"
                  icon="notifications-outline"
                  iconOnly
                  variant="ghost"
                  size="sm"
                  wide
                >
                  <NotificationList
                    items={notifications}
                    defaultFilter="unread"
                    onItemClick={markNotificationRead}
                    onDismiss={dismissNotification}
                    onMarkAllRead={markAllNotificationsRead}
                    onClearRead={clearReadNotifications}
                  />
                </Popover>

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
                      <Text muted small>
                        顯示時間區間
                      </Text>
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
                          notify(
                            `每週起始日已改為${weekStart === "sun" ? "週日" : "週一"}`,
                            "success",
                          );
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
                          notify(
                            `時間格密度已改為${density === "compact" ? "精簡" : "標準"}`,
                            "success",
                          );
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
                        notify(checked ? "已顯示週末" : "已隱藏週末", "info");
                      }}
                    />
                  </Stack>
                </Popover>
              </>
            }
          />
        }
      >
        <CalendarWorkspace
          defaultDate="2026-12-13"
          currentTime="09:45"
          categories={calendarCategories}
          participants={calendarParticipants}
          currentParticipantId="lin"
          events={initialCalendarEvents}
          preferences={preferences}
          onNotify={notify}
        />
      </InsetShell>
      {toast}
    </>
  );
}
