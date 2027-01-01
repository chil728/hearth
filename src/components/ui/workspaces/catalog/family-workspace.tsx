"use client";

import {
  type CSSProperties,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button as Trigger,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover as AriaPopover,
} from "react-aria-components";
import { Avatar, Badge, Button, Icon, type IconName, Text } from "../../primitives/base";
import {
  ChecklistBlock,
  EventBlock,
  type Member,
  MembersBlock,
  type ScheduleItem,
  type Task,
  Timeline,
} from "../../patterns/blocks";
import type { Datum } from "../../composites/display/charts";
import { Progress } from "../../composites/display/data";
import { Alert, EmptyState } from "../../composites/feedback/feedback";
import { Checkbox, Form, SegmentedControl, Switch, TextField } from "../../primitives/fields";
import { Card, Stack } from "../../composites/layout/layout";
import { Calendar, Select } from "../../composites/forms/pickers";
import pickers from "../../composites/forms/pickers.module.css";
import { scrollFadeRef } from "../../foundations/scroll-fade";
import { SearchField } from "../../primitives/search";
import styles from "./family-workspace.module.css";

export type WorkspaceEvent = ScheduleItem & { date: string };
export type WorkspaceView = "today" | "calendar" | "lists" | "members" | "settings";

type Period = "week" | "month" | "year";

export type FamilyWorkspaceProps = {
  spaceName?: string;
  defaultDate: string;
  events: readonly WorkspaceEvent[];
  tasks: readonly Task[];
  members: readonly Member[];
  roles?: readonly string[];
  yearlySeries?: readonly Datum[];
};

const navItems: readonly { id: WorkspaceView; label: string; icon: IconName }[] = [
  { id: "today", label: "今天", icon: "space-dashboard-outline" },
  { id: "calendar", label: "行事曆", icon: "calendar-month-outline" },
  { id: "lists", label: "共享清單", icon: "check-circle-outline" },
  { id: "members", label: "成員", icon: "group-outline" },
  { id: "settings", label: "設定", icon: "settings-outline" },
];

const periodOptions: readonly { value: Period; label: string }[] = [
  { value: "week", label: "本週" },
  { value: "month", label: "本月" },
  { value: "year", label: "全年" },
];

const weekdayNames = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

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

export function FamilyWorkspace({
  spaceName: initialSpaceName = "林家",
  defaultDate,
  events: initialEvents,
  tasks: initialTasks,
  members: initialMembers,
  roles = ["管理員", "成員", "訪客"],
  yearlySeries,
}: FamilyWorkspaceProps) {
  const [spaceName, setSpaceName] = useState(initialSpaceName);
  const [view, setView] = useState<WorkspaceView>("today");
  const [period, setPeriod] = useState<Period>("month");
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [events, setEvents] = useState<WorkspaceEvent[]>(() => [...initialEvents]);
  const [tasks, setTasks] = useState<Task[]>(() => [...initialTasks]);
  const [members, setMembers] = useState<Member[]>(() => [...initialMembers]);
  const [activeMemberId, setActiveMemberId] = useState(initialMembers[0]?.id ?? "");
  const [draftTask, setDraftTask] = useState("");
  const [addingEvent, setAddingEvent] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  /* Settings state */
  const [weekStart, setWeekStart] = useState("sun");
  const [reminder, setReminder] = useState("15");
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifyDigest, setNotifyDigest] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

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
  const baseWeekday = useMemo(() => {
    const utcDay = new Date(Date.UTC(base.year, base.month - 1, base.day)).getUTCDay();
    return weekdayNames[utcDay] ?? "";
  }, [base.day, base.month, base.year]);

  const weekEnd = useMemo(() => addDaysIso(defaultDate, 6), [defaultDate]);
  const monthPrefix = `${base.year}-${String(base.month).padStart(2, "0")}`;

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
    return sortedEvents.filter((item) => item.date.startsWith(String(base.year)));
  }, [base.year, defaultDate, monthPrefix, period, sortedEvents, weekEnd]);

  const nextEvent = useMemo(
    () => sortedEvents.find((item) => item.date >= defaultDate) ?? sortedEvents[0],
    [defaultDate, sortedEvents],
  );

  const doneCount = useMemo(() => tasks.filter((item) => item.done).length, [tasks]);
  const remainingCount = tasks.length - doneCount;

  const activeMember = useMemo(
    () => members.find((item) => item.id === activeMemberId) ?? members[0],
    [activeMemberId, members],
  );

  const chart = useMemo(() => {
    if (period === "year" && yearlySeries?.length) {
      const total = yearlySeries.reduce((sum, item) => sum + (item.value ?? 0), 0);
      return {
        label: "全年週末",
        unit: " 天",
        highlight: `${base.month}月`,
        defaultReadout: `${total} 天`,
        bars: yearlySeries,
      };
    }

    if (period === "week") {
      const days = Array.from({ length: 7 }, (_, index) => {
        const iso = addDaysIso(defaultDate, index);
        const count = periodEvents.filter((item) => item.date === iso).length;
        return { label: formatShortDate(iso), value: count };
      });
      return {
        label: "本週行程",
        unit: " 筆",
        highlight: formatShortDate(defaultDate),
        defaultReadout: `${periodEvents.length} 筆`,
        bars: days,
      };
    }

    const weeks = [1, 2, 3, 4, 5].map((index) => {
      const startDay = (index - 1) * 7 + 1;
      const endDay = Math.min(index * 7, 31);
      const count = periodEvents.filter((item) => {
        const { day } = parseIso(item.date);
        return day >= startDay && day <= endDay;
      }).length;
      return { label: `第 ${index} 週`, value: count };
    });
    const currentWeek = `第 ${Math.min(5, Math.floor((base.day - 1) / 7) + 1)} 週`;
    return {
      label: "本月節奏",
      unit: " 筆",
      highlight: currentWeek,
      defaultReadout: `${periodEvents.length} 筆`,
      bars: weeks,
    };
  }, [base.day, base.month, defaultDate, period, periodEvents, yearlySeries]);

  const maxBar = useMemo(
    () => chart.bars.reduce((max, item) => Math.max(max, item.value ?? 0), 1),
    [chart.bars],
  );
  const activeBar = hoveredBar ? chart.bars.find((item) => item.label === hoveredBar) : undefined;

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
    () => (trimmed ? tasks.filter((item) => item.label.toLowerCase().includes(trimmed)) : []),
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

  function toggleTask(id: string) {
    setTasks((prev) => prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  }

  function addQuickTask() {
    const label = draftTask.trim();
    if (!label) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), label, done: false }]);
    setDraftTask("");
  }

  function openDateInCalendar(date: string) {
    setSelectedDate(date);
    setQuery("");
    setView("calendar");
  }

  const headerTitle = trimmed
    ? "搜尋結果"
    : view === "today"
      ? `${base.month} 月 ${base.day} 日`
      : view === "calendar"
        ? "行事曆"
        : view === "lists"
          ? "共享清單"
          : view === "members"
            ? "成員"
            : "設定";

  const headerMeta = trimmed
    ? undefined
    : view === "today"
      ? baseWeekday
      : view === "lists"
        ? `${doneCount} / ${tasks.length}`
        : view === "members"
          ? `${members.length} 位`
          : undefined;

  return (
    <div className={styles.host}>
      <section className={styles.frame} aria-label={`${spaceName}工作區`}>
      <aside className={styles.sidebar}>
        <div className={styles.spaceHead}>
          <span className={styles.spaceMark} aria-hidden="true">
            <Icon name="family-home" size="sm" />
          </span>
          <span className={styles.spaceName}>{spaceName}</span>
        </div>

        <SearchField label="搜尋" size="sm" value={query} onChange={setQuery} />

        <nav
          ref={navRef}
          className={styles.nav}
          aria-label="工作區導覽"
          data-measured={indicator ? "true" : undefined}
          data-animated={animated ? "true" : undefined}
        >
          {indicator && !trimmed && (
            <span
              className={styles.navIndicator}
              aria-hidden="true"
              style={
                {
                  "--ws-nav-y": `${indicator.top}px`,
                  "--ws-nav-h": `${indicator.height}px`,
                } as CSSProperties
              }
            />
          )}
          {navItems.map((item) => {
            const count =
              item.id === "calendar"
                ? events.length
                : item.id === "lists"
                  ? remainingCount
                  : item.id === "members"
                    ? members.length
                    : undefined;
            const isCurrent = !trimmed && view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={styles.navBtn}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => {
                  setQuery("");
                  setView(item.id);
                  setHoveredBar(null);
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
            <MenuTrigger>
              <Trigger
                className={styles.memberTrigger}
                aria-label={`切換成員，目前為${activeMember.name}`}
              >
                <Avatar name={activeMember.name} src={activeMember.src} size="sm" />
                <span className={styles.navLabel}>{activeMember.name}</span>
                <span className={styles.memberRole}>{activeMember.role}</span>
                <Icon name="expand-more" />
              </Trigger>
              <AriaPopover className={pickers.popup} placement="top start" offset={6} data-size="sm">
                <Menu
                  ref={scrollFadeRef}
                  aria-label="切換檢視成員"
                  className={pickers.list}
                  onAction={(key) => setActiveMemberId(String(key))}
                >
                  {members.map((member) => (
                    <MenuItem
                      key={member.id}
                      id={member.id}
                      textValue={member.name}
                      className={pickers.option}
                    >
                      <span>{member.name}</span>
                      {member.id === activeMember.id && <Icon name="check" />}
                    </MenuItem>
                  ))}
                </Menu>
              </AriaPopover>
            </MenuTrigger>
          </div>
        )}
      </aside>

      <div className={styles.main}>
        <header className={styles.mainHead}>
          <div className={styles.mainHeading}>
            <h2 className={styles.mainTitle}>{headerTitle}</h2>
            {headerMeta && <span className={styles.mainMeta}>{headerMeta}</span>}
          </div>

          {!trimmed && view === "today" && (
            <SegmentedControl
              label="檢視期間"
              size="sm"
              value={period}
              onChange={(next) => {
                setPeriod(next);
                setHoveredBar(null);
              }}
              options={periodOptions}
            />
          )}

          {!trimmed && view === "calendar" && (
            <Button
              size="sm"
              variant={addingEvent ? "ghost" : "primary"}
              icon={addingEvent ? "close" : "add"}
              onClick={() => setAddingEvent((prev) => !prev)}
            >
              {addingEvent ? "收合" : "新增行程"}
            </Button>
          )}
        </header>

        <div className={styles.content}>
          {trimmed ? (
            matchedEvents.length + matchedTasks.length + matchedMembers.length === 0 ? (
              <EmptyState
                message="找不到符合的項目。"
                action={
                  <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                    清除搜尋
                  </Button>
                }
              />
            ) : (
              <Stack gap={16}>
                {matchedEvents.length > 0 && (
                  <div className={styles.searchSection}>
                    <h3 className={styles.searchHeading}>行事曆</h3>
                    <ul className={styles.eventList}>
                      {matchedEvents.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={styles.eventRow}
                            onClick={() => openDateInCalendar(item.date)}
                          >
                            <span className={styles.eventDate}>{formatShortDate(item.date)}</span>
                            <span className={styles.eventTime}>{item.time}</span>
                            <span className={styles.eventTitle}>{item.title}</span>
                            <span className={styles.eventPlace}>{item.place ?? "—"}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {matchedTasks.length > 0 && (
                  <div className={styles.searchSection}>
                    <h3 className={styles.searchHeading}>共享清單</h3>
                    <ul className={styles.taskList}>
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
                  </div>
                )}

                {matchedMembers.length > 0 && (
                  <div className={styles.searchSection}>
                    <h3 className={styles.searchHeading}>成員</h3>
                    <Stack gap={8}>
                      {matchedMembers.map((person) => (
                        <Stack key={person.id} direction="row" justify="space-between" gap={8}>
                          <Stack direction="row" gap={8}>
                            <Avatar name={person.name} src={person.src} size="sm" />
                            <Text>{person.name}</Text>
                          </Stack>
                          <Badge size="sm">{person.role}</Badge>
                        </Stack>
                      ))}
                    </Stack>
                  </div>
                )}
              </Stack>
            )
          ) : view === "today" ? (
            <>
              <div className={styles.highlightRow}>
                <Card
                  variant="accent"
                  padding={16}
                  onClick={nextEvent ? () => openDateInCalendar(nextEvent.date) : undefined}
                >
                  <div className={styles.nextBody}>
                    <span className={styles.nextTag}>下一場行程</span>
                    <strong className={styles.nextTitle}>{nextEvent?.title ?? "目前無行程"}</strong>
                    <div className={styles.nextMetaRow}>
                      <span>
                        {nextEvent ? `${formatShortDate(nextEvent.date)} ${nextEvent.time}` : "—"}
                      </span>
                      <span>{nextEvent?.place ?? ""}</span>
                    </div>
                  </div>
                </Card>

                <Card variant="elevated" padding={16}>
                  <div className={styles.chartBody}>
                    <div className={styles.chartHead}>
                      <span className={styles.tileLabel}>
                        {activeBar ? activeBar.label : chart.label}
                      </span>
                      <span className={styles.chartReadout}>
                        {activeBar
                          ? activeBar.value === null
                            ? "—"
                            : `${activeBar.value}${chart.unit}`
                          : chart.defaultReadout}
                      </span>
                    </div>
                    <section
                      className={styles.bars}
                      aria-label={chart.label}
                      onMouseLeave={() => setHoveredBar(null)}
                    >
                      {chart.bars.map((bar) => {
                        const value = bar.value ?? 0;
                        const height =
                          value > 0 ? Math.max(18, Math.round((value / maxBar) * 100)) : 8;
                        const isHighlight = bar.label === chart.highlight;
                        const isActive = hoveredBar === bar.label;
                        return (
                          <button
                            key={bar.label}
                            type="button"
                            className={styles.barSlot}
                            data-highlight={isHighlight || undefined}
                            data-active={isActive || undefined}
                            aria-label={`${bar.label}，${bar.value === null ? "—" : `${bar.value}${chart.unit}`}`}
                            onMouseEnter={() => setHoveredBar(bar.label)}
                            onFocus={() => setHoveredBar(bar.label)}
                            onBlur={() => setHoveredBar(null)}
                            onClick={() =>
                              setHoveredBar((prev) => (prev === bar.label ? null : bar.label))
                            }
                          >
                            <span className={styles.barFill} style={{ height: `${height}%` }} />
                          </button>
                        );
                      })}
                    </section>
                  </div>
                </Card>

                <Card variant="subtle" padding={16}>
                  <div className={styles.progressTile}>
                    <span className={styles.tileLabel}>清單進度</span>
                    <strong className={styles.bigFigure}>
                      {tasks.length ? `${doneCount} / ${tasks.length}` : "—"}
                    </strong>
                    <Progress
                      label="完成進度"
                      size="sm"
                      value={tasks.length ? doneCount : null}
                      max={tasks.length}
                    />
                  </div>
                </Card>
              </div>

              <div className={styles.splitPanels}>
                <Card
                  variant="default"
                  padding={16}
                  title="近期行程"
                  action={
                    <Button variant="ghost" size="sm" onClick={() => setView("calendar")}>
                      月曆
                    </Button>
                  }
                >
                  {periodEvents.length ? (
                    <ul className={styles.eventList}>
                      {periodEvents.slice(0, 5).map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={styles.eventRow}
                            onClick={() => openDateInCalendar(item.date)}
                          >
                            <span className={styles.eventDate}>{formatShortDate(item.date)}</span>
                            <span className={styles.eventTime}>{item.time}</span>
                            <span className={styles.eventTitle}>{item.title}</span>
                            <span className={styles.eventPlace}>{item.place ?? "—"}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState message="這段期間沒有行程。" />
                  )}
                </Card>

                <Card
                  variant="default"
                  padding={16}
                  title="待辦物品"
                  action={
                    <Button variant="ghost" size="sm" onClick={() => setView("lists")}>
                      全部
                    </Button>
                  }
                >
                  <div className={styles.taskStack}>
                    {tasks.length ? (
                      <ul className={styles.taskList}>
                        {tasks.slice(0, 5).map((task) => (
                          <li key={task.id}>
                            <Checkbox
                              size="sm"
                              checked={task.done}
                              label={task.label}
                              onChange={() => toggleTask(task.id)}
                            />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyState message="清單裡還沒有物品。" />
                    )}

                    <form
                      className={styles.quickAddRow}
                      onSubmit={(event) => {
                        event.preventDefault();
                        addQuickTask();
                      }}
                    >
                      <div className={styles.hiddenLabel}>
                        <TextField
                          label="新增物品"
                          size="sm"
                          placeholder="新增物品"
                          value={draftTask}
                          onChange={(event) => setDraftTask(event.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" icon="add" disabled={!draftTask.trim()}>
                        加入
                      </Button>
                    </form>
                  </div>
                </Card>
              </div>
            </>
          ) : view === "calendar" ? (
            <Stack gap={16}>
              {addingEvent && (
                <Card variant="subtle" padding={16}>
                  <EventBlock
                    key={selectedDate}
                    label="新增行程"
                    initial={{
                      title: "",
                      date: selectedDate,
                      time: "10:00",
                      color: "#0EA5E9",
                    }}
                    onSave={(saved) => {
                      setEvents((prev) => [
                        ...prev,
                        {
                          id: crypto.randomUUID(),
                          date: saved.date,
                          time: saved.time,
                          title: saved.title,
                        },
                      ]);
                      setSelectedDate(saved.date);
                      setAddingEvent(false);
                    }}
                  />
                </Card>
              )}

              <div className={styles.calendarSplit}>
                <Calendar
                  label="月曆"
                  value={selectedDate}
                  onChange={setSelectedDate}
                  marked={events.map((item) => item.date)}
                />
                <Card variant="default" padding={16} title={selectedDate.replaceAll("-", " / ")}>
                  <Timeline items={selectedDayEvents} />
                </Card>
              </div>
            </Stack>
          ) : view === "lists" ? (
            <ChecklistBlock title="完成進度" items={tasks} onChange={setTasks} />
          ) : view === "members" ? (
            <MembersBlock
              members={members}
              roles={roles}
              onRoleChange={(id, role) =>
                setMembers((prev) =>
                  prev.map((person) => (person.id === id ? { ...person, role } : person)),
                )
              }
            />
          ) : (
            <Form
              label="空間設定"
              onSubmit={(event) => {
                event.preventDefault();
                setSettingsSaved(true);
              }}
            >
              <div className={styles.settingsList}>
                <div className={styles.settingsRow}>
                  <span className={styles.settingsLabel}>空間名稱</span>
                  <div className={styles.settingsControl}>
                    <TextField
                      label="空間名稱"
                      size="sm"
                      value={spaceName}
                      onChange={(event) => {
                        setSpaceName(event.target.value);
                        setSettingsSaved(false);
                      }}
                    />
                  </div>
                </div>

                <div className={styles.settingsRow}>
                  <span className={styles.settingsLabel}>每週起始日</span>
                  <div className={styles.settingsEnd}>
                    <SegmentedControl
                      label="每週起始日"
                      size="sm"
                      value={weekStart}
                      onChange={(next) => {
                        setWeekStart(next);
                        setSettingsSaved(false);
                      }}
                      options={[
                        { value: "sun", label: "週日" },
                        { value: "mon", label: "週一" },
                      ]}
                    />
                  </div>
                </div>

                <div className={styles.settingsRow}>
                  <span className={styles.settingsLabel}>預設提醒</span>
                  <div className={styles.settingsControl}>
                    <Select
                      label="預設提醒"
                      size="sm"
                      value={reminder}
                      onChange={(val) => {
                        if (val) setReminder(val);
                        setSettingsSaved(false);
                      }}
                      options={[
                        { value: "15", label: "提前 15 分鐘" },
                        { value: "30", label: "提前 30 分鐘" },
                        { value: "60", label: "提前 1 小時" },
                        { value: "off", label: "不提醒" },
                      ]}
                    />
                  </div>
                </div>

                <div className={styles.settingsRow}>
                  <span className={styles.settingsLabel}>行程異動通知</span>
                  <div className={styles.settingsEnd}>
                    <Switch
                      size="sm"
                      label="行程異動通知"
                      hideLabel
                      checked={notifyPush}
                      onChange={(event) => {
                        setNotifyPush(event.target.checked);
                        setSettingsSaved(false);
                      }}
                    />
                  </div>
                </div>

                <div className={styles.settingsRow}>
                  <span className={styles.settingsLabel}>每週摘要</span>
                  <div className={styles.settingsEnd}>
                    <Switch
                      size="sm"
                      label="每週摘要"
                      hideLabel
                      checked={notifyDigest}
                      onChange={(event) => {
                        setNotifyDigest(event.target.checked);
                        setSettingsSaved(false);
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.settingsFoot}>
                {settingsSaved && <Alert tone="success">已儲存</Alert>}
                <Button type="submit" size="sm">
                  儲存
                </Button>
              </div>
            </Form>
          )}
        </div>
      </div>
    </section>
    </div>
  );
}
