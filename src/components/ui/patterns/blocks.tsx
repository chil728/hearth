"use client";

import { useMemo, useRef, useState } from "react";
import { Avatar, Badge, Button, Icon, IconButton, type IconName, Text } from "../primitives/base";
import {
  AreaChart,
  type Datum,
  GroupedBarChart,
  MiniChart,
  type MiniChartVariant,
  Sparkline,
  StackedAreaChart,
} from "../composites/display/charts";
import { DataTable, Progress, type TableVariant } from "../composites/display/data";
import { Alert, Dialog, EmptyState } from "../composites/feedback/feedback";
import { Checkbox, Form, SegmentedControl, TextField } from "../primitives/fields";
import { ColorPicker } from "../composites/forms/inputs";
import { Card, CardDateBadge, Stack } from "../composites/layout/layout";
import { Disclosure } from "../composites/layout/navigation";
import { Calendar, DatePicker, DropdownMenu, TimePicker } from "../composites/forms/pickers";
import { SearchField } from "../primitives/search";
import styles from "./blocks.module.css";

export type EventValues = { title: string; date: string; time: string; color: string; place?: string };

export type ScheduleItem = {
  id: string;
  time: string;
  title: string;
  place?: string;
};

function parseDateParts(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return { month: `${m || 1}月`, day: d || 1 };
}

export function Timeline({ items }: { items: readonly ScheduleItem[] }) {
  if (!items.length)
    return <EmptyState size="sm" message="當天沒有行程。" />;
  return (
    <ol className={styles.timeline}>
      {items.map(({ id, time, title, place }) => (
        <li key={id}>
          <time dateTime={time}>{time}</time>
          <Stack gap={4}>
            <Text>{title}</Text>
            {place && (
              <Text muted small>
                {place}
              </Text>
            )}
          </Stack>
        </li>
      ))}
    </ol>
  );
}

export function CalendarBlock({
  defaultDate,
  events: initialEvents,
}: {
  defaultDate: string;
  events: readonly (ScheduleItem & { date: string })[];
}) {
  const [date, setDate] = useState(defaultDate);
  const [events, setEvents] = useState(() => [...initialEvents]);
  const [adding, setAdding] = useState(false);

  const items = useMemo(
    () =>
      events
        .filter((event) => event.date === date)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [events, date],
  );
  const { month, day } = parseDateParts(date);

  return (
    <div className={styles.schedule}>
      <div className={styles.calendarCenter}>
        <Calendar
          label="行程月曆"
          value={date}
          onChange={setDate}
          marked={events.map((event) => event.date)}
        />
      </div>

      <section className={styles.scheduleList} aria-label="當日行程" aria-live="polite">
        <div className={styles.scheduleHead}>
          <div className={styles.scheduleTitleWrap}>
            <CardDateBadge month={month} day={day} />
            <div className={styles.scheduleTitleCopy}>
              <h3>{date.replaceAll("-", " / ")}</h3>
              <Text muted small>
                {items.length ? `共 ${items.length} 筆行程` : "當日尚無安排"}
              </Text>
            </div>
          </div>
          <Button size="sm" variant="secondary" icon="add" onClick={() => setAdding(true)}>
            新增
          </Button>
        </div>

        {items.length ? (
          <Timeline items={items} />
        ) : (
          <EmptyState
            message="這天沒有行程。"
            action={
              <Button size="sm" variant="outline" icon="add" onClick={() => setAdding(true)}>
                安排行程
              </Button>
            }
          />
        )}
      </section>

      <Dialog title="新增行程" open={adding} onClose={() => setAdding(false)}>
        <EventBlock
          key={date}
          label="新增當日行程"
          initial={{ title: "", date, time: "10:00", color: "#0EA5E9", place: "" }}
          onSave={(saved) => {
            setEvents((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                date: saved.date,
                time: saved.time,
                title: saved.title,
                place: saved.place?.trim() || undefined,
              },
            ]);
            setDate(saved.date);
            setAdding(false);
          }}
        />
      </Dialog>
    </div>
  );
}

export function EventBlock({
  initial,
  onSave,
  label = "編輯行程",
}: {
  initial: EventValues;
  onSave: (event: EventValues) => void;
  label?: string;
}) {
  const [event, setEvent] = useState(initial);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);

  function change(key: keyof EventValues, value: string | null) {
    setEvent((prev) => ({ ...prev, [key]: value ?? "" }));
    setSaved(false);
  }

  return (
    <Form
      label={label}
      onSubmit={(e) => {
        e.preventDefault();
        if (!event.title.trim() || !event.date || !event.time) {
          setInvalid(true);
          return;
        }
        setInvalid(false);
        onSave({ ...event, title: event.title.trim(), place: event.place?.trim() || undefined });
        setSaved(true);
      }}
    >
      <div className={styles.event}>
        <TextField
          label="行程名稱"
          value={event.title}
          placeholder="例如：河濱野餐"
          required
          onChange={(e) => change("title", e.target.value)}
          error={invalid && !event.title.trim() ? "請輸入行程名稱。" : undefined}
        />
        <ColorPicker
          label="行程顏色"
          value={event.color}
          onChange={(color) => change("color", color)}
        />
        <DatePicker
          label="日期"
          value={event.date || null}
          required
          onChange={(date) => change("date", date)}
          error={invalid && !event.date ? "請選擇日期。" : undefined}
        />
        <TimePicker
          label="時間"
          value={event.time || null}
          required
          onChange={(time) => change("time", time)}
          error={invalid && !event.time ? "請選擇時間。" : undefined}
        />
        <div className={styles.eventWide}>
          <TextField
            label="地點（選填）"
            value={event.place ?? ""}
            placeholder="例如：河濱公園"
            onChange={(e) => change("place", e.target.value)}
          />
        </div>
      </div>
      <div className={styles.footer}>
        {saved && <Alert tone="success">已套用行程</Alert>}
        <Button
          variant="ghost"
          onClick={() => {
            setEvent(initial);
            setSaved(false);
            setInvalid(false);
          }}
        >
          重設
        </Button>
        <Button type="submit">套用</Button>
      </div>
    </Form>
  );
}

export type Task = { id: string; label: string; done: boolean };
export function ChecklistBlock({
  title,
  items,
  onChange,
}: {
  title: string;
  items: readonly Task[];
  onChange: (items: Task[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const input = useRef<HTMLInputElement>(null);

  const done = items.filter((t) => t.done).length;
  const visible = useMemo(() => {
    if (filter === "todo") return items.filter((t) => !t.done);
    if (filter === "done") return items.filter((t) => t.done);
    return items;
  }, [items, filter]);

  return (
    <Stack gap={12}>
      <Progress label={title} value={items.length ? done : null} max={items.length} />

      <div className={styles.inlineHeader}>
        <SegmentedControl
          label="篩選狀態"
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `全部 (${items.length})` },
            { value: "todo", label: `待辦 (${items.length - done})` },
            { value: "done", label: `已完成 (${done})` },
          ]}
        />
        {done > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange(items.filter((item) => !item.done))}
          >
            清除已完成
          </Button>
        )}
      </div>

      {visible.length ? (
        <ul className={styles.list}>
          {visible.map((item) => (
            <li key={item.id} data-done={item.done || undefined}>
              <Checkbox
                checked={item.done}
                label={item.label}
                onChange={() =>
                  onChange(items.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)))
                }
              />
              <Stack direction="row" gap={4}>
                <Badge size="sm" tone={item.done ? "success" : "neutral"}>
                  {item.done ? "已完成" : "待準備"}
                </Badge>
                <IconButton
                  size="sm"
                  icon="close"
                  label={`移除${item.label}`}
                  onClick={() => {
                    onChange(items.filter((t) => t.id !== item.id));
                    input.current?.focus();
                  }}
                />
              </Stack>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          message={items.length ? "此篩選條件下沒有項目。" : "清單裡還沒有物品。"}
          action={
            filter !== "all" ? (
              <Button size="sm" variant="outline" onClick={() => setFilter("all")}>
                顯示全部
              </Button>
            ) : undefined
          }
        />
      )}

      <Form
        label="新增物品"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          onChange([...items, { id: crypto.randomUUID(), label: draft.trim(), done: false }]);
          setDraft("");
          if (filter === "done") setFilter("all");
          input.current?.focus();
        }}
      >
        <div className={styles.add}>
          <TextField
            ref={input}
            label="攜帶物品"
            placeholder="輸入新物品名稱"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit" disabled={!draft.trim()} icon="add">
            加入
          </Button>
        </div>
      </Form>
    </Stack>
  );
}

export type Member = { id: string; name: string; src?: string; role: string };
export function MembersBlock({
  members,
  roles,
  onRoleChange,
}: {
  members: readonly Member[];
  roles: readonly string[];
  onRoleChange: (id: string, role: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const visible = useMemo(
    () =>
      members.filter((person) => {
        if (roleFilter !== "all" && person.role !== roleFilter) return false;
        return person.name.toLowerCase().includes(search.trim().toLowerCase());
      }),
    [members, roleFilter, search],
  );

  return (
    <Stack gap={12}>
      <div className={styles.tableControls}>
        <div className={styles.tableSearch}>
          <SearchField label="搜尋成員" value={search} onChange={setSearch} size="sm" />
        </div>
        <SegmentedControl
          label="依身分篩選"
          size="sm"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: "all", label: "全部" },
            ...roles.map((r) => ({ value: r, label: r })),
          ]}
        />
      </div>

      {visible.length ? (
        <ul className={styles.memberList}>
          {visible.map(({ name, src, role, id }) => (
            <li key={id} className={styles.memberRow}>
              <div className={styles.memberIdentity}>
                <Avatar name={name} src={src} size="sm" />
                <div className={styles.memberText}>
                  <span className={styles.memberName}>{name}</span>
                  <Text muted small>
                    {role === roles[0] ? "管理空間與共享排程" : "檢視與編輯共享項目"}
                  </Text>
                </div>
              </div>
              <DropdownMenu
                size="sm"
                label={role}
                ariaLabel={`${name}的身分`}
                items={roles.map((label) => ({ label, value: label }))}
                onAction={(next) => onRoleChange(id, next)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          message="找不到符合條件的成員。"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSearch("");
                setRoleFilter("all");
              }}
            >
              重設篩選
            </Button>
          }
        />
      )}
    </Stack>
  );
}

type Period = { label: string; data: readonly Datum[] };
export function ChartBlock({
  title,
  periods,
  unit = "",
}: {
  title: string;
  periods: readonly Period[];
  unit?: string;
}) {
  const [selection, setSelection] = useState(periods[0]?.label);
  const period = periods.find((p) => p.label === selection) ?? periods[0];
  if (!period) return <EmptyState message="目前沒有資料。" />;
  const total = period.data.reduce((sum, item) => sum + (item.value ?? NaN), 0);

  return (
    <Stack gap={16}>
      <div className={styles.openHeader}>
        <div className={styles.openHeaderCopy}>
          <Text muted small>
            {title}
          </Text>
          <p className={styles.heroFigure}>
            {Number.isFinite(total) && period.data.length ? `${total}${unit}` : "—"}
          </p>
        </div>
        <SegmentedControl
          label="統計期間"
          size="sm"
          value={period.label}
          onChange={setSelection}
          options={periods.map(({ label }) => ({ value: label, label }))}
        />
      </div>

      <AreaChart title={period.label} data={period.data} unit={unit} />

      <Disclosure title="查看每月明細">
        <DataTable
          caption={title}
          size="sm"
          variant="compact"
          sortable
          columns={[
            { label: "期間" },
            { label: "合計", numeric: true },
          ]}
          rows={period.data.map(({ label, value }) => ({
            id: label,
            cells: [label, value === null ? null : value + unit],
            sortValues: [label, value],
          }))}
        />
      </Disclosure>
    </Stack>
  );
}

export type StatTrend = {
  label: string;
  direction?: "up" | "down" | "flat";
};

export type StatChart = {
  data: readonly Datum[];
  type?: MiniChartVariant;
  unit?: string;
};

export type StatItem = {
  label: string;
  value: string;
  detail: string;
  icon?: IconName;
  trend?: StatTrend;
  chart?: StatChart;
  featured?: boolean;
};

export function StatsBlock({
  metrics,
  trendTitle,
  trendData,
  unit = "",
}: {
  metrics: readonly StatItem[];
  trendTitle?: string;
  trendData?: readonly Datum[];
  unit?: string;
}) {
  return (
    <div className={styles.statsWrap}>
      <div className={styles.statsGrid}>
        {metrics.map((metric) => {
          const direction = metric.trend?.direction ?? "flat";
          const trendTone =
            direction === "up" ? "success" : direction === "down" ? "danger" : "neutral";
          return (
            <div key={metric.label} className={styles.statCell}>
              <Card
                variant={metric.featured ? "elevated" : "subtle"}
                padding={16}
                leading={metric.icon ? <Icon name={metric.icon} size="sm" /> : undefined}
                title={metric.label}
                action={
                  metric.trend ? (
                    <Badge size="sm" tone={trendTone}>
                      <span className={styles.trendInline}>
                        {direction !== "flat" && (
                          <Icon
                            name={direction === "up" ? "arrow-upward" : "arrow-downward"}
                            label={direction === "up" ? "上升" : "下降"}
                          />
                        )}
                        {metric.trend.label}
                      </span>
                    </Badge>
                  ) : undefined
                }
                metric={{ value: metric.value, detail: metric.detail }}
              >
                {metric.chart && (
                  <div className={styles.statChart}>
                    <MiniChart
                      label={`${metric.label}走勢`}
                      data={metric.chart.data}
                      variant={metric.chart.type}
                      unit={metric.chart.unit ?? unit}
                    />
                  </div>
                )}
              </Card>
            </div>
          );
        })}
      </div>
      {trendTitle && trendData && (
        <Sparkline title={trendTitle} data={trendData} unit={unit} size="sm" />
      )}
    </div>
  );
}

export type ScheduleTableRow = {
  id: string;
  title: string;
  date: string;
  time: string;
  place: string | null;
  owner: string;
  status: "已確認" | "待確認" | "進行中";
  attendees: number;
};

const statusTone = {
  已確認: "success",
  待確認: "warning",
  進行中: "info",
} as const;

export function ScheduleTableBlock({ rows }: { rows: readonly ScheduleTableRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [variant, setVariant] = useState<TableVariant>("striped");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (!q) return true;
      return [row.title, row.place ?? "", row.owner, row.date].some((field) =>
        field.toLowerCase().includes(q),
      );
    });
  }, [rows, query, status]);

  return (
    <Stack gap={12}>
      <div className={styles.tableControls}>
        <div className={styles.tableSearch}>
          <SearchField label="搜尋行程" value={query} onChange={setQuery} size="sm" />
        </div>
        <SegmentedControl
          label="狀態篩選"
          size="sm"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "全部" },
            { value: "已確認", label: "已確認" },
            { value: "待確認", label: "待確認" },
            { value: "進行中", label: "進行中" },
          ]}
        />
        <SegmentedControl
          label="表格樣式"
          size="sm"
          value={variant}
          onChange={setVariant}
          options={[
            { value: "default", label: "預設" },
            { value: "striped", label: "斑馬紋" },
            { value: "bordered", label: "格線" },
            { value: "compact", label: "緊湊" },
          ]}
        />
      </div>
      {filtered.length ? (
        <DataTable
          caption={`行程清單（${filtered.length} 筆）`}
          variant={variant}
          sortable
          columnToggle
          columns={[
            { id: "title", label: "行程名稱", hideable: false },
            { id: "date", label: "日期" },
            { id: "time", label: "時間" },
            { id: "place", label: "地點" },
            { id: "owner", label: "負責成員" },
            { id: "attendees", label: "人數", numeric: true },
            { id: "status", label: "狀態" },
          ]}
          rows={filtered.map((row) => ({
            id: row.id,
            cells: [
              row.title,
              row.date,
              row.time,
              row.place,
              row.owner,
              `${row.attendees} 人`,
              <Badge key="status" size="sm" tone={statusTone[row.status]}>
                {row.status}
              </Badge>,
            ],
            sortValues: [
              row.title,
              row.date,
              row.time,
              row.place,
              row.owner,
              row.attendees,
              row.status,
            ],
          }))}
        />
      ) : (
        <EmptyState
          message="找不到符合條件的行程。"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setQuery("");
                setStatus("all");
              }}
            >
              清除篩選
            </Button>
          }
        />
      )}
    </Stack>
  );
}

export function ComparisonChartBlock({
  title,
  series,
  data,
  unit = "",
}: {
  title: string;
  series: readonly [string, string];
  data: readonly (Datum & { comparison: number | null })[];
  unit?: string;
}) {
  const [mode, setMode] = useState<"area" | "bar">("area");
  const [range, setRange] = useState<"all" | "h1" | "h2">("all");
  const slice = range === "h1" ? data.slice(0, 6) : range === "h2" ? data.slice(6) : data;
  const primaryTotal = slice.reduce((sum, item) => sum + (item.value ?? 0), 0);
  const secondaryTotal = slice.reduce((sum, item) => sum + (item.comparison ?? 0), 0);

  return (
    <Stack gap={16}>
      <div className={styles.openHeader}>
        <div className={styles.openHeaderCopy}>
          <h3 className={styles.openTitle}>{title}</h3>
          <Stack direction="row" gap={8}>
            <Badge size="sm" tone="info">
              {series[0]} {primaryTotal}
              {unit}
            </Badge>
            <Badge size="sm" tone="warning">
              {series[1]} {secondaryTotal}
              {unit}
            </Badge>
          </Stack>
        </div>
        <div className={styles.chartActions}>
          <SegmentedControl
            label="時間範圍"
            size="sm"
            value={range}
            onChange={setRange}
            options={[
              { value: "all", label: "全年" },
              { value: "h1", label: "上半年" },
              { value: "h2", label: "下半年" },
            ]}
          />
          <SegmentedControl
            label="圖表型態"
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: "area", label: "面積圖", icon: "area-chart-outline" },
              { value: "bar", label: "長條圖", icon: "bar-chart" },
            ]}
          />
        </div>
      </div>

      {mode === "area" ? (
        <StackedAreaChart title={title} series={series} data={slice} unit={unit} />
      ) : (
        <GroupedBarChart title={title} series={series} data={slice} unit={unit} />
      )}
    </Stack>
  );
}
