"use client";

import {
  type CSSProperties,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Avatar, Badge, Button, Icon, type IconName, IconButton, Text } from "../../primitives/base";
import {
  ChecklistBlock,
  EventBlock,
  type Member,
  MembersBlock,
  type ScheduleItem,
  type Task,
  Timeline,
} from "../../patterns/blocks";
import { ColumnChart, type Datum, DonutChart, MiniChart, RadialChart } from "../../composites/display/charts";
import { DataTable, Progress } from "../../composites/display/data";
import { Dialog, Drawer, EmptyState, Popover, useToast } from "../../composites/feedback/feedback";
import { Checkbox, Form, SegmentedControl, TextField } from "../../primitives/fields";
import { Card, CardDateBadge, Stack } from "../../composites/layout/layout";
import { Disclosure, Tabs } from "../../composites/layout/navigation";
import { Calendar, DropdownMenu, Select } from "../../composites/forms/pickers";
import { SearchField } from "../../primitives/search";
import { SettingsBlock } from "../../patterns/sidebar-blocks";
import styles from "./dashboard.module.css";

export type DashboardEvent = ScheduleItem & { date: string; color?: string };

export type DashboardView =
  | "overview"
  | "calendar"
  | "checklist"
  | "members"
  | "analytics"
  | "settings";

type Period = "week" | "month" | "year";

export type DashboardBlockProps = {
  brand?: string;
  label?: string;
  chromeTitle?: string;
  chromeStatus?: string;
  defaultDate: string;
  defaultView?: DashboardView;
  events: readonly DashboardEvent[];
  tasks: readonly Task[];
  members: readonly Member[];
  roles?: readonly string[];
  yearlySeries?: readonly Datum[];
  yearlySeriesLabel?: string;
  yearlySeriesUnit?: string;
};

const navItems: readonly { id: DashboardView; label: string; icon: IconName }[] = [
  { id: "overview", label: "總覽", icon: "space-dashboard-outline" },
  { id: "calendar", label: "行事曆", icon: "calendar-month-outline" },
  { id: "checklist", label: "物品清單", icon: "check-circle-outline" },
  { id: "members", label: "成員", icon: "group-outline" },
  { id: "analytics", label: "統計分析", icon: "bar-chart" },
  { id: "settings", label: "空間設定", icon: "settings-outline" },
];

const periodOptions: readonly { value: Period; label: string }[] = [
  { value: "week", label: "本週" },
  { value: "month", label: "本月" },
  { value: "year", label: "全年" },
];

function parseIso(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { year: y || 2026, month: m || 1, day: d || 1 };
}

function addDaysIso(date: string, offset: number) {
  const { year, month, day } = parseIso(date);
  const next = new Date(Date.UTC(year, month - 1, day + offset));
  return next.toISOString().slice(0, 10);
}

function formatShortDate(date: string) {
  const { month, day } = parseIso(date);
  return `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
}

export function DashboardBlock({
  brand = "Hearth",
  label = "Hearth 儀表板預覽",
  chromeTitle = "林家共享空間",
  chromeStatus = "本機預覽模式",
  defaultDate,
  defaultView = "overview",
  events: initialEvents,
  tasks: initialTasks,
  members: initialMembers,
  roles = ["管理員", "成員", "訪客"],
  yearlySeries,
  yearlySeriesLabel = "每月週末天數",
  yearlySeriesUnit = " 天",
}: DashboardBlockProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [view, setView] = useState<DashboardView>(defaultView);
  const [period, setPeriod] = useState<Period>("month");
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [dayMode, setDayMode] = useState<"rows" | "timeline">("rows");

  const [events, setEvents] = useState<DashboardEvent[]>(() => [...initialEvents]);
  const [tasks, setTasks] = useState<Task[]>(() => [...initialTasks]);
  const [members, setMembers] = useState<Member[]>(() => [...initialMembers]);
  const [activeMemberId, setActiveMemberId] = useState(initialMembers[0]?.id ?? "");

  const [draftTask, setDraftTask] = useState("");
  const [addingEvent, setAddingEvent] = useState(false);
  const [editingEvent, setEditingEvent] = useState<DashboardEvent | null>(null);

  const [invitingMember, setInvitingMember] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState(roles[1] ?? roles[0] ?? "成員");

  const { notify, toast } = useToast();

  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [animated, setAnimated] = useState(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || (!view && !query)) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        setIndicator(null);
        return;
      }
      setIndicator((prev) => {
        if (prev && (prev.top !== active.offsetTop || prev.height !== active.offsetHeight)) {
          setAnimated(true);
        }
        return { top: active.offsetTop, height: active.offsetHeight };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [view, query]);

  const base = useMemo(() => parseIso(defaultDate), [defaultDate]);
  const weekEnd = useMemo(() => addDaysIso(defaultDate, 6), [defaultDate]);
  const monthPrefix = useMemo(
    () => `${base.year}-${String(base.month).padStart(2, "0")}`,
    [base.month, base.year],
  );
  const yearPrefix = String(base.year);

  const sortedEvents = useMemo(
    () =>
      [...events].sort(
        (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time),
      ),
    [events],
  );

  const periodEvents = useMemo(() => {
    if (period === "week") {
      return sortedEvents.filter((item) => item.date >= defaultDate && item.date <= weekEnd);
    }
    if (period === "month") {
      return sortedEvents.filter((item) => item.date.startsWith(monthPrefix));
    }
    return sortedEvents.filter((item) => item.date.startsWith(yearPrefix));
  }, [defaultDate, monthPrefix, period, sortedEvents, weekEnd, yearPrefix]);

  const uniqueDates = useMemo(
    () => new Set(periodEvents.map((item) => item.date)).size,
    [periodEvents],
  );

  const doneCount = useMemo(() => tasks.filter((t) => t.done).length, [tasks]);
  const remainingCount = tasks.length - doneCount;
  const adminCount = useMemo(
    () => members.filter((m) => m.role === roles[0]).length,
    [members, roles],
  );

  const activeMember = useMemo(
    () => members.find((m) => m.id === activeMemberId) ?? members[0],
    [activeMemberId, members],
  );

  const upcomingEvents = useMemo(
    () => sortedEvents.filter((item) => item.date >= defaultDate).slice(0, 4),
    [defaultDate, sortedEvents],
  );

  const chart = useMemo(() => {
    if (period === "year" && yearlySeries?.length) {
      const total = yearlySeries.reduce((sum, item) => sum + (item.value ?? 0), 0);
      return {
        label: yearlySeriesLabel,
        unit: yearlySeriesUnit,
        totalText: `${total}${yearlySeriesUnit}`,
        bars: yearlySeries,
      };
    }

    if (period === "week") {
      const days = Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysIso(defaultDate, i);
        const count = periodEvents.filter((e) => e.date === iso).length;
        return { label: formatShortDate(iso), value: count };
      });
      return {
        label: "本週每日行程",
        unit: " 筆",
        totalText: `${periodEvents.length} 筆`,
        bars: days,
      };
    }

    const weeks = [1, 2, 3, 4, 5].map((index) => {
      const startDay = (index - 1) * 7 + 1;
      const endDay = Math.min(index * 7, 31);
      const count = periodEvents.filter((e) => {
        const { day } = parseIso(e.date);
        return day >= startDay && day <= endDay;
      }).length;
      return { label: `第 ${index} 週`, value: count };
    });
    return {
      label: "本月各週行程",
      unit: " 筆",
      totalText: `${periodEvents.length} 筆`,
      bars: weeks,
    };
  }, [
    defaultDate,
    period,
    periodEvents,
    yearlySeries,
    yearlySeriesLabel,
    yearlySeriesUnit,
  ]);

  const roleBreakdown = useMemo(
    () =>
      roles.map((roleName) => ({
        label: roleName,
        value: members.filter((m) => m.role === roleName).length,
      })),
    [members, roles],
  );

  const trimmed = query.trim().toLowerCase();
  const matchedEvents = useMemo(
    () =>
      trimmed
        ? sortedEvents.filter((item) =>
            [item.title, item.place ?? "", item.date, item.time].some((text) =>
              text.toLowerCase().includes(trimmed),
            ),
          )
        : [],
    [sortedEvents, trimmed],
  );
  const matchedTasks = useMemo(
    () =>
      trimmed ? tasks.filter((item) => item.label.toLowerCase().includes(trimmed)) : [],
    [tasks, trimmed],
  );
  const matchedMembers = useMemo(
    () =>
      trimmed
        ? members.filter((item) =>
            [item.name, item.role].some((text) => text.toLowerCase().includes(trimmed)),
          )
        : [],
    [members, trimmed],
  );

  const selectedDayEvents = useMemo(
    () =>
      events
        .filter((item) => item.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [events, selectedDate],
  );

  const currentNav = navItems.find((item) => item.id === view) ?? navItems[0];
  const selectedParts = parseIso(selectedDate);

  function toggleTask(id: string) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  function addQuickTask() {
    const text = draftTask.trim();
    if (!text) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), label: text, done: false }]);
    setDraftTask("");
    notify(`已加入「${text}」`, "success");
  }

  function openDateInCalendar(date: string) {
    setSelectedDate(date);
    setQuery("");
    setView("calendar");
  }

  const periodHeading =
    period === "week"
      ? {
          primary: `${formatShortDate(defaultDate)} – ${formatShortDate(weekEnd)}`,
          secondary: `${base.year}`,
        }
      : period === "month"
        ? { primary: `${base.month} 月`, secondary: `${base.year}` }
        : { primary: `${base.year} 年`, secondary: "全年" };

  return (
    <article className={styles.window} aria-label={label}>
      <div className={styles.chrome}>
        <div className={styles.chromeLeft}>
          <div className={styles.dots} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          {chromeTitle && <span className={styles.chromeTitle}>{chromeTitle}</span>}
        </div>
        {chromeStatus && (
          <Badge size="sm" tone="neutral">
            {chromeStatus}
          </Badge>
        )}
      </div>

      <div className={styles.shell} data-collapsed={!sidebarOpen || undefined}>
        <aside className={styles.sidebar} aria-hidden={!sidebarOpen}>
          <div className={styles.sidebarInner}>
            <div className={styles.brand}>
              <Icon name="family-home" />
              <span>{brand}</span>
            </div>

            <SearchField label="搜尋" size="sm" value={query} onChange={setQuery} />

            <nav
              ref={navRef}
              className={styles.nav}
              aria-label="儀表板導覽"
              data-measured={indicator ? "true" : undefined}
              data-animated={animated ? "true" : undefined}
            >
              {indicator && !trimmed && (
                <span
                  className={styles.navIndicator}
                  aria-hidden="true"
                  style={
                    {
                      "--nav-y": `${indicator.top}px`,
                      "--nav-h": `${indicator.height}px`,
                    } as CSSProperties
                  }
                />
              )}
              {navItems.map((item) => {
                const count =
                  item.id === "calendar"
                    ? events.length
                    : item.id === "checklist"
                      ? remainingCount
                      : item.id === "members"
                        ? members.length
                        : undefined;
                const isCurrent = !trimmed && view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isCurrent ? "page" : undefined}
                    data-no-press=""
                    onClick={() => {
                      setQuery("");
                      setView(item.id);
                    }}
                  >
                    <Icon name={item.icon} />
                    <span className={styles.navLabel}>{item.label}</span>
                    {count !== undefined && (
                      <span className={styles.navTrailing}>
                        <span className={styles.navCount}>{count}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {activeMember && (
              <div className={styles.sidebarFoot}>
                <Avatar name={activeMember.name} src={activeMember.src} size="sm" />
                <div className={styles.sidebarMemberCopy}>
                  <strong>{activeMember.name}</strong>
                  <span>{activeMember.role}</span>
                </div>
              </div>
            )}
          </div>
        </aside>

        <div className={styles.main}>
          <header className={styles.topbar}>
            <div className={styles.crumb}>
              <IconButton
                size="sm"
                icon="dock-to-left-outline"
                label={sidebarOpen ? "收合側邊欄" : "展開側邊欄"}
                aria-expanded={sidebarOpen}
                onClick={() => setSidebarOpen((prev) => !prev)}
              />
              <span className={styles.crumbSep} aria-hidden="true" />
              <Icon name={trimmed ? "search" : currentNav.icon} size="sm" />
              <span>{trimmed ? "搜尋結果" : currentNav.label}</span>
              {trimmed && (
                <Badge size="sm" tone="info">
                  {matchedEvents.length + matchedTasks.length + matchedMembers.length} 筆
                </Badge>
              )}
            </div>

            <div className={styles.topbarActions}>
              <Popover label={`提醒 (${upcomingEvents.length})`} size="sm">
                <Stack gap={12}>
                  <Stack direction="row" justify="space-between" gap={8}>
                    <Text>近期行程</Text>
                    <Badge size="sm" tone="info">
                      {upcomingEvents.length} 筆
                    </Badge>
                  </Stack>
                  {upcomingEvents.length ? (
                    <div className={styles.openList}>
                      {upcomingEvents.map((item) => {
                        const parts = parseIso(item.date);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={styles.openEventRow}
                            onClick={() => openDateInCalendar(item.date)}
                          >
                            <CardDateBadge month={`${parts.month}月`} day={parts.day} />
                            <div className={styles.openEventCopy}>
                              <strong>{item.title}</strong>
                              <span>{`${item.time}${item.place ? `，${item.place}` : ""}`}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <Text small muted>
                      目前沒有即將到來的行程。
                    </Text>
                  )}
                </Stack>
              </Popover>

              {activeMember && (
                <DropdownMenu
                  size="sm"
                  label={activeMember.name}
                  ariaLabel="切換檢視成員"
                  items={members.map((m) => ({
                    value: m.id,
                    label: `${m.name}（${m.role}）`,
                    icon: m.id === activeMember.id ? "check" : "group-outline",
                  }))}
                  onAction={(id) => {
                    setActiveMemberId(id);
                    const picked = members.find((m) => m.id === id);
                    if (picked) notify(`已切換檢視身分為「${picked.name}」`);
                  }}
                />
              )}

              <Button size="sm" icon="add" onClick={() => setAddingEvent(true)}>
                新增行程
              </Button>
            </div>
          </header>

          <div className={styles.body}>
            {trimmed ? (
              <Stack gap={16}>
                {matchedEvents.length + matchedTasks.length + matchedMembers.length === 0 ? (
                  <EmptyState
                    message="找不到符合的項目。"
                    action={
                      <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                        清除搜尋
                      </Button>
                    }
                  />
                ) : (
                  <>
                    {matchedEvents.length > 0 && (
                      <section className={styles.openSection}>
                        <div className={styles.sectionHead}>
                          <h4>符合的行程</h4>
                          <Badge size="sm" tone="info">
                            {matchedEvents.length} 筆
                          </Badge>
                        </div>
                        <div className={styles.openList}>
                          {matchedEvents.map((item) => {
                            const parts = parseIso(item.date);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                className={styles.openEventRow}
                                onClick={() => setEditingEvent(item)}
                              >
                                <CardDateBadge month={`${parts.month}月`} day={parts.day} />
                                <div className={styles.openEventCopy}>
                                  <strong>{item.title}</strong>
                                  <span>{`${item.time}${item.place ? `，${item.place}` : ""}`}</span>
                                </div>
                                <span className={styles.rowAction}>編輯</span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {matchedTasks.length > 0 && (
                      <section className={styles.openSection}>
                        <div className={styles.sectionHead}>
                          <h4>符合的物品</h4>
                          <Badge size="sm">{matchedTasks.length} 項</Badge>
                        </div>
                        <ul className={styles.quickChecklist}>
                          {matchedTasks.map((task) => (
                            <li key={task.id}>
                              <Checkbox
                                size="sm"
                                checked={task.done}
                                label={task.label}
                                onChange={() => toggleTask(task.id)}
                              />
                              <Badge size="sm" tone={task.done ? "success" : "neutral"}>
                                {task.done ? "已完成" : "待準備"}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {matchedMembers.length > 0 && (
                      <section className={styles.openSection}>
                        <div className={styles.sectionHead}>
                          <h4>符合的成員</h4>
                          <Badge size="sm">{matchedMembers.length} 位</Badge>
                        </div>
                        <div className={styles.memberStrip}>
                          {matchedMembers.map((person) => (
                            <div key={person.id} className={styles.memberChip}>
                              <Avatar name={person.name} src={person.src} size="sm" />
                              <div className={styles.sidebarMemberCopy}>
                                <strong>{person.name}</strong>
                                <span>{person.role}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </Stack>
            ) : view === "overview" ? (
              <Stack gap={16}>
                <div className={styles.viewHeader}>
                  <h3 className={styles.viewTitle}>
                    {periodHeading.primary}
                    <span className={styles.viewSubtle}>{periodHeading.secondary}</span>
                  </h3>
                  <SegmentedControl
                    label="檢視期間"
                    size="sm"
                    value={period}
                    onChange={setPeriod}
                    options={periodOptions}
                  />
                </div>

                {/* Distinct KPI Cards */}
                <div className={styles.metrics}>
                  <Card
                    variant="subtle"
                    padding={16}
                    leading={<Icon name="calendar-month-outline" size="sm" />}
                    title="已排行程"
                    metric={{
                      value: String(periodEvents.length),
                      unit: "筆",
                      detail: uniqueDates > 0 ? `涵蓋 ${uniqueDates} 個日期` : "尚無安排",
                    }}
                    onClick={() => setView("calendar")}
                  />

                  <Card
                    variant="subtle"
                    padding={16}
                    leading={<Icon name="check-circle-outline" size="sm" />}
                    title="清單進度"
                    metric={{
                      value: tasks.length ? `${doneCount} / ${tasks.length}` : "—",
                      detail:
                        tasks.length === 0
                          ? "尚未建立項目"
                          : remainingCount === 0
                            ? "已全部準備完成"
                            : `尚餘 ${remainingCount} 項待準備`,
                    }}
                    onClick={() => setView("checklist")}
                  />

                  <Card
                    variant="subtle"
                    padding={16}
                    leading={<Icon name="group-outline" size="sm" />}
                    title="成員"
                    metric={{
                      value: String(members.length),
                      unit: "位",
                      detail: `${adminCount} 位${roles[0]}`,
                    }}
                    onClick={() => setView("members")}
                  />

                  <Card variant="elevated" padding={16}>
                    <div className={styles.metricChartCard}>
                      <div className={styles.metricChartHead}>
                        <span className={styles.metricLabel}>{chart.label}</span>
                        <Badge size="sm" tone="info">
                          {chart.totalText}
                        </Badge>
                      </div>
                      <MiniChart
                        label={chart.label}
                        data={chart.bars}
                        variant={period === "year" ? "area" : "bar"}
                        unit={chart.unit}
                      />
                    </div>
                  </Card>
                </div>

                {/* Open 2-column workspace separated by spacing and a single subtle hairline */}
                <div className={styles.workspace}>
                  <section className={styles.openSection}>
                    <div className={styles.sectionHead}>
                      <h4>活動與行程</h4>
                      <Button variant="ghost" size="sm" onClick={() => setView("calendar")}>
                        開啟月曆
                      </Button>
                    </div>

                    <Tabs
                      label="總覽分頁"
                      size="sm"
                      items={[
                        {
                          label: "行程列表",
                          content: periodEvents.length ? (
                            <div className={styles.openList}>
                              {periodEvents.slice(0, 5).map((item) => {
                                const parts = parseIso(item.date);
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className={styles.openEventRow}
                                    onClick={() => setEditingEvent(item)}
                                  >
                                    <CardDateBadge month={`${parts.month}月`} day={parts.day} />
                                    <div className={styles.openEventCopy}>
                                      <strong>{item.title}</strong>
                                      <span>{`${item.time}${item.place ? `，${item.place}` : ""}`}</span>
                                    </div>
                                    <span className={styles.rowAction}>編輯</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <EmptyState
                              message="這段期間沒有行程。"
                              action={
                                <Button
                                  size="sm"
                                  variant="outline"
                                  icon="add"
                                  onClick={() => setAddingEvent(true)}
                                >
                                  新增行程
                                </Button>
                              }
                            />
                          ),
                        },
                        {
                          label: "期間圖表",
                          content: (
                            <ColumnChart
                              title={chart.label}
                              unit={chart.unit}
                              data={chart.bars}
                              size="sm"
                            />
                          ),
                        },
                        {
                          label: "明細表格",
                          content: periodEvents.length ? (
                            <DataTable
                              caption={`${periodHeading.primary}行程清單`}
                              size="sm"
                              variant="compact"
                              sortable
                              columnToggle
                              columns={[
                                { id: "title", label: "行程", hideable: false },
                                { id: "date", label: "日期" },
                                { id: "time", label: "時間" },
                                { id: "place", label: "地點" },
                              ]}
                              rows={periodEvents.map((ev) => ({
                                id: ev.id,
                                cells: [ev.title, ev.date, ev.time, ev.place ?? null],
                                sortValues: [ev.title, ev.date, ev.time, ev.place ?? null],
                              }))}
                            />
                          ) : (
                            <EmptyState message="目前沒有可顯示的明細。" />
                          ),
                        },
                      ]}
                    />
                  </section>

                  <section className={styles.sideSection}>
                    <div className={styles.sectionHead}>
                      <h4>準備清單</h4>
                      <Button variant="ghost" size="sm" onClick={() => setView("checklist")}>
                        完整管理
                      </Button>
                    </div>

                    <Stack gap={12}>
                      <Progress
                        label="完成進度"
                        size="sm"
                        value={tasks.length ? doneCount : null}
                        max={tasks.length}
                      />
                      {tasks.length ? (
                        <ul className={styles.quickChecklist}>
                          {tasks.slice(0, 5).map((task) => (
                            <li key={task.id}>
                              <Checkbox
                                size="sm"
                                checked={task.done}
                                label={task.label}
                                onChange={() => toggleTask(task.id)}
                              />
                              <Badge size="sm" tone={task.done ? "success" : "neutral"}>
                                {task.done ? "已完成" : "待辦"}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <EmptyState message="清單裡還沒有物品。" />
                      )}
                      <Form
                        label="快速新增物品"
                        onSubmit={(e) => {
                          e.preventDefault();
                          addQuickTask();
                        }}
                      >
                        <div className={styles.quickAdd}>
                          <TextField
                            label="新增物品"
                            size="sm"
                            value={draftTask}
                            placeholder="輸入物品名稱"
                            onChange={(e) => setDraftTask(e.target.value)}
                          />
                          <Button
                            type="submit"
                            size="sm"
                            icon="add"
                            disabled={!draftTask.trim()}
                          >
                            加入
                          </Button>
                        </div>
                      </Form>
                    </Stack>
                  </section>
                </div>
              </Stack>
            ) : view === "calendar" ? (
              <Stack gap={16}>
                <div className={styles.viewHeader}>
                  <h3 className={styles.viewTitle}>行事曆</h3>
                  <Stack direction="row" gap={8}>
                    <SegmentedControl
                      label="行程顯示方式"
                      size="sm"
                      value={dayMode}
                      onChange={setDayMode}
                      options={[
                        { value: "rows", label: "列表" },
                        { value: "timeline", label: "時間軸" },
                      ]}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="add"
                      onClick={() => setAddingEvent(true)}
                    >
                      新增行程
                    </Button>
                  </Stack>
                </div>

                <div className={styles.calendarView}>
                  <div className={styles.calendarCenter}>
                    <Calendar
                      label="月曆"
                      value={selectedDate}
                      onChange={setSelectedDate}
                      marked={events.map((item) => item.date)}
                    />
                  </div>

                  <section className={styles.calendarAgenda} aria-label="當日行程" aria-live="polite">
                    <div className={styles.agendaHead}>
                      <CardDateBadge month={`${selectedParts.month}月`} day={selectedParts.day} />
                      <div className={styles.openEventCopy}>
                        <strong>{selectedDate.replaceAll("-", " / ")}</strong>
                        <span>
                          {selectedDayEvents.length
                            ? `當日共 ${selectedDayEvents.length} 筆行程`
                            : "這天尚無安排"}
                        </span>
                      </div>
                    </div>

                    {selectedDayEvents.length ? (
                      dayMode === "timeline" ? (
                        <Timeline items={selectedDayEvents} />
                      ) : (
                        <div className={styles.openList}>
                          {selectedDayEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              className={styles.openEventRow}
                              onClick={() => setEditingEvent(ev)}
                            >
                              <span className={styles.eventTimeCol}>{ev.time}</span>
                              <div className={styles.openEventCopy}>
                                <strong>{ev.title}</strong>
                                {ev.place && <span>{ev.place}</span>}
                              </div>
                              <span className={styles.rowAction}>編輯</span>
                            </button>
                          ))}
                        </div>
                      )
                    ) : (
                      <EmptyState
                        message="當天沒有行程。"
                        action={
                          <Button
                            size="sm"
                            variant="outline"
                            icon="add"
                            onClick={() => setAddingEvent(true)}
                          >
                            為這天新增行程
                          </Button>
                        }
                      />
                    )}
                  </section>
                </div>

                <Disclosure title={`查看全部排程明細（${sortedEvents.length} 筆）`}>
                  <DataTable
                    caption="所有行程"
                    size="sm"
                    variant="striped"
                    sortable
                    columnToggle
                    columns={[
                      { id: "title", label: "行程名稱", hideable: false },
                      { id: "date", label: "日期" },
                      { id: "time", label: "時間" },
                      { id: "place", label: "地點" },
                    ]}
                    rows={sortedEvents.map((ev) => ({
                      id: ev.id,
                      cells: [ev.title, ev.date, ev.time, ev.place ?? null],
                      sortValues: [ev.title, ev.date, ev.time, ev.place ?? null],
                    }))}
                  />
                </Disclosure>
              </Stack>
            ) : view === "checklist" ? (
              <Stack gap={16}>
                <div className={styles.viewHeader}>
                  <h3 className={styles.viewTitle}>物品清單</h3>
                  <Badge
                    size="sm"
                    tone={remainingCount === 0 && tasks.length > 0 ? "success" : "info"}
                  >
                    {doneCount} / {tasks.length} 完成
                  </Badge>
                </div>

                <div className={styles.checklistSplit}>
                  <RadialChart
                    title="整體準備進度"
                    size="sm"
                    value={tasks.length ? doneCount : null}
                    max={tasks.length || 1}
                  />
                  <ChecklistBlock
                    title="出遊與日常準備"
                    items={tasks}
                    onChange={(next) => setTasks(next)}
                  />
                </div>
              </Stack>
            ) : view === "members" ? (
              <Stack gap={16}>
                <div className={styles.viewHeader}>
                  <h3 className={styles.viewTitle}>成員</h3>
                  <Button
                    size="sm"
                    icon="add"
                    onClick={() => {
                      setInviteName("");
                      setInviteRole(roles[1] ?? roles[0] ?? "成員");
                      setInvitingMember(true);
                    }}
                  >
                    邀請成員
                  </Button>
                </div>
                <MembersBlock
                  members={members}
                  roles={roles}
                  onRoleChange={(id, role) => {
                    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, role } : m)));
                    const target = members.find((m) => m.id === id);
                    if (target) notify(`已將「${target.name}」變更為${role}`, "success");
                  }}
                />
              </Stack>
            ) : view === "analytics" ? (
              <Stack gap={16}>
                <div className={styles.viewHeader}>
                  <h3 className={styles.viewTitle}>統計分析</h3>
                  <SegmentedControl
                    label="統計期間"
                    size="sm"
                    value={period}
                    onChange={setPeriod}
                    options={periodOptions}
                  />
                </div>
                <div className={styles.analyticsGrid}>
                  <ColumnChart
                    title={chart.label}
                    unit={chart.unit}
                    data={chart.bars}
                    size="sm"
                  />
                  <DonutChart
                    title="成員身分分布"
                    unit=" 位"
                    data={roleBreakdown}
                    size="sm"
                  />
                </div>
                <DataTable
                  caption={`${chart.label}明細`}
                  size="sm"
                  variant="striped"
                  sortable
                  columns={[
                    { id: "period", label: "區間" },
                    { id: "value", label: "數值", numeric: true },
                  ]}
                  rows={chart.bars.map((row) => ({
                    id: row.label,
                    cells: [row.label, row.value === null ? null : `${row.value}${chart.unit}`],
                    sortValues: [row.label, row.value],
                  }))}
                />
              </Stack>
            ) : (
              <Stack gap={16}>
                <div className={styles.viewHeader}>
                  <h3 className={styles.viewTitle}>空間設定</h3>
                </div>
                <SettingsBlock onSaved={() => notify("已儲存空間偏好設定", "success")} />
              </Stack>
            )}
          </div>
        </div>
      </div>

      {/* Add Event Dialog */}
      <Dialog title="新增行程" open={addingEvent} onClose={() => setAddingEvent(false)}>
        <EventBlock
          key={`add-${selectedDate}`}
          label="新增行程"
          initial={{
            title: "",
            date: selectedDate,
            time: "10:00",
            color: "#0EA5E9",
            place: "",
          }}
          onSave={(saved) => {
            setEvents((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                date: saved.date,
                time: saved.time,
                title: saved.title,
                place: saved.place,
                color: saved.color,
              },
            ]);
            setSelectedDate(saved.date);
            setAddingEvent(false);
            notify(`已新增行程「${saved.title}」`, "success");
          }}
        />
      </Dialog>

      {/* Edit / Delete Event Drawer */}
      <Drawer
        side="right"
        title={editingEvent ? `編輯「${editingEvent.title}」` : "行程詳情"}
        open={Boolean(editingEvent)}
        onClose={() => setEditingEvent(null)}
      >
        {editingEvent && (
          <Stack gap={16}>
            <EventBlock
              key={editingEvent.id}
              label="修改行程內容"
              initial={{
                title: editingEvent.title,
                date: editingEvent.date,
                time: editingEvent.time,
                color: editingEvent.color ?? "#0EA5E9",
                place: editingEvent.place ?? "",
              }}
              onSave={(saved) => {
                setEvents((prev) =>
                  prev.map((item) =>
                    item.id === editingEvent.id
                      ? {
                          ...item,
                          title: saved.title,
                          date: saved.date,
                          time: saved.time,
                          place: saved.place,
                          color: saved.color,
                        }
                      : item,
                  ),
                );
                setEditingEvent(null);
                notify(`已更新「${saved.title}」`, "success");
              }}
            />
            <div className={styles.drawerDanger}>
              <Text small muted>
                不需要這筆行程時可直接移除
              </Text>
              <Button
                size="sm"
                variant="danger"
                icon="delete-outline"
                onClick={() => {
                  const removed = editingEvent.title;
                  setEvents((prev) => prev.filter((item) => item.id !== editingEvent.id));
                  setEditingEvent(null);
                  notify(`已移除行程「${removed}」`, "warning");
                }}
              >
                移除行程
              </Button>
            </div>
          </Stack>
        )}
      </Drawer>

      {/* Invite Member Dialog */}
      <Dialog title="邀請成員" open={invitingMember} onClose={() => setInvitingMember(false)}>
        <Form
          label="邀請成員"
          onSubmit={(e) => {
            e.preventDefault();
            if (!inviteName.trim()) return;
            const name = inviteName.trim();
            setMembers((prev) => [...prev, { id: crypto.randomUUID(), name, role: inviteRole }]);
            setInvitingMember(false);
            notify(`已邀請「${name}」加入空間`, "success");
          }}
        >
          <TextField
            label="成員姓名"
            placeholder="例如：林小安"
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            required
          />
          <Select
            label="指派身分"
            value={inviteRole}
            onChange={(val) => val && setInviteRole(val)}
            options={roles.map((r) => ({ value: r, label: r }))}
          />
          <Stack direction="row" justify="end" gap={8}>
            <Button variant="ghost" onClick={() => setInvitingMember(false)}>
              取消
            </Button>
            <Button type="submit" disabled={!inviteName.trim()} icon="add">
              加入空間
            </Button>
          </Stack>
        </Form>
      </Dialog>

      {toast}
    </article>
  );
}
