"use client";

import { type CalendarEvent, nextOccurrence, occursOn } from "@/domain/calendar";
import { HearthLandscape } from "../../primitives/hearth-landscape";

import { ConfirmDialog, FormActions } from "../../patterns/actions";

import { overviewModules } from "@/domain/boards";
import { type BoardEditor, ModuleBoard } from "../../patterns/module-board";
import { parseDate } from "@internationalized/date";
import NextLink from "next/link";
import { useRef, useState } from "react";
import { AvatarGroup } from "../../composites/display/avatar-group";
import { Button, IconButton, Link, Text } from "../../primitives/base";
import type { CalendarParticipant } from "./calendar-workspace";
import { timeLabel } from "../../foundations/time";
import { DonutChart, GroupedBarChart, MultiLineChart } from "../../composites/display/charts";
import { Alert, Dialog, EmptyState, type Notify, useToast } from "../../composites/feedback/feedback";
import { Form, SegmentedControl, TextField } from "../../primitives/fields";
import { PageHeader, Stack } from "../../composites/layout/layout";
import { categories, type Entry, shortDate, summarize } from "@/domain/ledger";
import { Calendar, DatePicker, DropdownMenu, Select } from "../../composites/forms/pickers";
import type { SettingsAccountingPrefs } from "../management/settings-workspace";
import styles from "./household-dashboard.module.css";

export type HouseholdDashboardProps = {
  editorLayout?: BoardEditor;
  today: string;
  time: string;
  events: readonly CalendarEvent[];
  participants: readonly CalendarParticipant[];
  entries: readonly Entry[];
  /** Return false to keep the editor open when persistence fails. */
  onEntriesChange?: (entries: Entry[]) => boolean | Promise<boolean>;
  preferences: SettingsAccountingPrefs;
  demo?: boolean;
  onDemoChange?: (demo: boolean) => void;
  weekStart?: "sun" | "mon";
  timeFormat?: "12h" | "24h";
  language?: "zh-Hant" | "en";
  period?: Period;
  plot?: "bars" | "line";
  onPeriodChange?: (period: Period) => void;
  onPlotChange?: (plot: "bars" | "line") => void;
  onNotify?: Notify;
  embedded?: boolean;
};

const periods = [
  { label: "最近 7 天", value: "7" },
  { label: "最近 14 天", value: "14" },
  { label: "最近 30 天", value: "30" },
  { label: "本期", value: "cycle" },
] as const;
type Period = (typeof periods)[number]["value"];
const kinds = [
  { value: "expense", label: "支出" },
  { value: "income", label: "收入" },
] as const;
const plots = [
  { value: "bars", label: "長條圖", icon: "bar-chart" },
  { value: "line", label: "折線圖", icon: "area-chart-outline" },
] as const;

function EntryEditor({
  entry,
  today,
  currency,
  onSave,
  onRemove,
  onClose,
}: {
  entry: Entry;
  today: string;
  currency: string;
  onSave: (entry: Entry) => boolean | Promise<boolean>;
  onRemove: () => boolean | Promise<boolean>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(entry);
  const [amount, setAmount] = useState(entry.amount ? String(entry.amount) : "");
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const valid = /^\d{1,9}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0;
  const title = entry.id ? "編輯紀錄" : "記一筆";
  return (
    <Dialog title={title} open onClose={onClose}>
      <Form
        label={title}
        onSubmit={async (event) => {
          event.preventDefault();
          setSubmitted(true);
          if (!valid || !draft.date || draft.date > today) return;
          const saved = await onSave({
            ...draft,
            id: draft.id || crypto.randomUUID?.() || String(Date.now()),
            title: draft.title.trim() || draft.category,
            amount: Number(amount),
          });
          if (!saved) setFailed(true);
        }}
      >
        <Stack fullWidth>
          <SegmentedControl
            fullWidth
            label="收支類型"
            options={kinds}
            value={draft.kind}
            onChange={(kind) => setDraft({ ...draft, kind, category: categories[kind][0] })}
          />
          <TextField
            label={`金額（${currency}）`}
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(event) => setAmount(event.target.value.trim())}
            error={
              submitted && !valid
                ? "請輸入大於 0 的金額，整數最多 9 位，小數最多 2 位。"
                : undefined
            }
          />
          <Select
            label="分類"
            value={draft.category}
            options={categories[draft.kind].map((value) => ({ label: value, value }))}
            onChange={(category) => category && setDraft({ ...draft, category })}
          />
          <TextField
            label="項目（選填）"
            placeholder={draft.category}
            value={draft.title}
            maxLength={48}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
          <DatePicker
            label="日期"
            value={draft.date || null}
            max={today}
            onChange={(date) => setDraft({ ...draft, date: date ?? "" })}
            error={
              submitted && (!draft.date || draft.date > today)
                ? "請選擇今天或更早的日期。"
                : undefined
            }
          />
          {failed && <Alert tone="danger">變更未儲存。請檢查連線並重新整理後再試。</Alert>}
          <FormActions
            onCancel={onClose}
            onDelete={entry.id ? () => setConfirm(true) : undefined}
            submitLabel={entry.id ? "儲存變更" : "儲存"}
          />
        </Stack>
      </Form>
      <ConfirmDialog
        title="刪除紀錄"
        message={`確定刪除「${entry.title}」嗎？`}
        confirmLabel="確認刪除"
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          setConfirm(false);
          if (!await onRemove()) setFailed(true);
        }}
      />
    </Dialog>
  );
}

export function HouseholdDashboard({
  editorLayout,
  today,
  time,
  events,
  participants,
  entries: initial,
  onEntriesChange,
  preferences,
  demo = false,
  onDemoChange,
  weekStart,
  timeFormat,
  language,
  period: controlledPeriod,
  plot: controlledPlot,
  onPlotChange,
  onPeriodChange,
  onNotify,
  embedded,
}: HouseholdDashboardProps) {
  const ledgerRef = useRef<HTMLElement>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [localPeriod, setPeriod] = useState<Period>("30");
  const [localPlot, setPlot] = useState<"bars" | "line">("bars");
  const period = controlledPeriod ?? localPeriod;
  const plot = controlledPlot ?? localPlot;
  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState<Entry | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [local, setLocal] = useState(initial);
  const entries = onEntriesChange ? initial : local;
  const update = onEntriesChange ?? setLocal;
  const { notify: localNotify, toast } = useToast();
  const notify = onNotify ?? localNotify;
  const { currency, settlementDay } = preferences;
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const summary = summarize(entries, today, period, settlementDay);
  const { income, expense, balance, counts, trend, breakdown, rows } = summary;
  const range = `${shortDate(summary.start)} – ${shortDate(today)}`;
  const list = (expanded ? [...entries].sort((a, b) => b.date.localeCompare(a.date)) : rows).filter(
    (row) => filter === "all" || row.kind === filter,
  );
  const week = Array.from({ length: 7 }, (_, i) => parseDate(today).add({ days: i }).toString());
  const hasEvents = (date: string) => events.some((event) => occursOn(event, date));
  const upcoming = events
    .flatMap((event) => nextOccurrence(event, today, time))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.allDay ? "" : a.startTime).localeCompare(b.allDay ? "" : b.startTime),
    );
  const agenda = selectedDate
    ? events
        .filter((event) => occursOn(event, selectedDate))
        .map((event) => ({ ...event, date: selectedDate }))
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    : upcoming;
  const Chart = plot === "bars" ? GroupedBarChart : MultiLineChart;
  function add() {
    setEditor({
      id: "",
      title: "",
      date: today,
      category: categories.expense[0],
      amount: 0,
      kind: "expense",
    });
  }
  function showAll() {
    setExpanded(true);
    setFilter("all");
    requestAnimationFrame(() => {
      ledgerRef.current?.focus();
      ledgerRef.current?.scrollIntoView({ block: "start" });
    });
  }

  return (
    <div className={styles.root}>
      {embedded && <PageHeader title="總覽" level={2} />}
      {!editorLayout?.editing && editorLayout?.layout.tiles.some((tile) => tile.id === "balance" && tile.hidden) && (
        <div className={styles.quickAdd}>
          <Button icon="add" onClick={add}>記一筆</Button>
        </div>
      )}
      <ModuleBoard
        modules={overviewModules}
        editor={editorLayout}
        footer={
          <p className={styles.storage}>
            {demo ? "示範帳本使用虛構資料，切換帳本後會重設。" : "只有你能查看收支和行程。"}
          </p>
        }
        content={{
          balance: (
            <section className={styles.money} aria-label="個人收支">
              <div className={styles.toolbar}>
                <div className={styles.actions}>
                  <DropdownMenu
                    label={periods.find((item) => item.value === period)?.label ?? "期間"}
                    items={periods}
                    ariaLabel="收支統計期間"
                    onAction={(value) => {
                      const next = periods.find((item) => item.value === value);
                      if (!next) return;
                      setPeriod(next.value);
                      onPeriodChange?.(next.value);
                      setExpanded(false);
                    }}
                  />
                  <span className={styles.range}>{range}</span>
                </div>
                <div className={styles.actions}>
                  <IconButton
                    label="記帳偏好"
                    icon="settings-outline"
                    href="/settings?section=accounting"
                  />
                  <Button icon="add" onClick={add}>
                    記一筆
                  </Button>
                </div>
              </div>
              <dl className={styles.metrics}>
                <div>
                  <dt>收支結餘</dt>
                  <dd>{money.format(balance)}</dd>
                </div>
                <div>
                  <dt>
                    <span className={styles.income} />
                    收入 <span className={styles.count}>{counts.income} 筆</span>
                  </dt>
                  <dd>{money.format(income)}</dd>
                </div>
                <div>
                  <dt>
                    <span className={styles.expense} />
                    支出 <span className={styles.count}>{counts.expense} 筆</span>
                  </dt>
                  <dd>{money.format(expense)}</dd>
                </div>
              </dl>
            </section>
          ),
          trend: rows.length > 0 && (
            <section className={styles.trend}>
              <div className={styles.toolbar}>
                <h2>每日收支</h2>
                <SegmentedControl
                  size="sm"
                  label="趨勢圖類型"
                  options={plots}
                  value={plot}
                  onChange={(next) => {
                    setPlot(next);
                    onPlotChange?.(next);
                  }}
                />
              </div>
              <Chart
                title={`每日收支（${currency}）`}
                hideTitle
                data={trend}
                formatValue={money.format}
                series={["收入", "支出"]}
              />
            </section>
          ),
          records:
            !entries.length || (!rows.length && !expanded) ? (
              <div className={styles.emptyWrap}>
                <EmptyState
                  size={entries.length ? "md" : "lg"}
                  illustration={!entries.length ? <HearthLandscape /> : undefined}
                  icon={entries.length ? "account-balance-wallet-outline" : undefined}
                  title={entries.length ? "這段期間沒有收支" : "還沒有收支紀錄"}
                  message={
                    entries.length
                      ? "換個期間，或查看全部紀錄。"
                      : "記下第一筆收入或支出，就能查看每日趨勢。"
                  }
                  action={
                    entries.length ? (
                      <Button variant="outline" onClick={showAll}>
                        查看全部收支
                      </Button>
                    ) : !demo && onDemoChange ? (
                      <Button variant="outline" onClick={() => onDemoChange(true)}>
                        查看示範帳本
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <section ref={ledgerRef} tabIndex={-1} className={styles.ledger}>
                <div className={styles.toolbar}>
                  <div className={styles.actions}>
                    <h2>{expanded ? "全部收支" : "近期收支"}</h2>
                    <Text muted small>
                      {list.length} 筆
                    </Text>
                  </div>
                  <div className={styles.actions}>
                    <SegmentedControl
                      size="sm"
                      label="明細類型"
                      options={[{ value: "all", label: "全部" }, ...kinds]}
                      value={filter}
                      onChange={setFilter}
                    />
                    {(expanded || entries.length > 5 || entries.length > rows.length) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => (expanded ? setExpanded(false) : showAll())}
                      >
                        {expanded ? "收合" : "查看全部"}
                      </Button>
                    )}
                  </div>
                </div>
                {list.length ? (
                  <ul className={styles.records}>
                    {(expanded ? list : list.slice(0, 5)).map((entry) => (
                      <li key={entry.id}>
                        <time dateTime={entry.date}>
                          {expanded ? entry.date.replaceAll("-", "/") : shortDate(entry.date)}
                        </time>
                        <b>{entry.title}</b>
                        <span className={styles.category}>{entry.category}</span>
                        <strong data-kind={entry.kind}>
                          {entry.kind === "income" ? "+" : "−"}
                          {money.format(entry.amount)}
                        </strong>
                        <IconButton
                          label={`編輯${entry.title}`}
                          size="sm"
                          icon="edit-outline"
                          onClick={() => setEditor(entry)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon="account-balance-wallet-outline" message="沒有符合的收支紀錄。" action={filter !== "all" && (
                    <Button variant="outline" size="sm" onClick={() => setFilter("all")}>清除篩選</Button>
                  )} />
                )}
              </section>
            ),
          calendar: (
            <section className={styles.planner} aria-label="行程">
              <div className={styles.toolbar}>
                <h2>行程</h2>
                <Link href={selectedDate ? `/calendar?date=${selectedDate}` : "/calendar"} size="sm">
                  開啟行事曆
                </Link>
              </div>
              <div className={styles.month}>
                <Calendar
                  label="查看行程"
                  fullWidth
                  weekStart={weekStart}
                  locale={language === "en" ? "en-US" : "zh-TW"}
                  value={selectedDate ?? today}
                  isMarked={hasEvents}
                  onChange={setSelectedDate}
                />
              </div>
              <div className={styles.week}>
                <span className={styles.weekRange}>{shortDate(week[0])} – {shortDate(week[6])}</span>
                {week.map((date) => (
                  <button
                    key={date}
                    type="button"
                    aria-label={`查看 ${shortDate(date)} 的行程`}
                    aria-pressed={date === (selectedDate ?? today)}
                    data-busy={hasEvents(date) || undefined}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span>
                      {new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-TW", {
                        weekday: "narrow",
                        timeZone: "UTC",
                      }).format(new Date(date))}
                    </span>
                    <strong>{parseDate(date).day}</strong>
                  </button>
                ))}
              </div>
            </section>
          ),
          agenda: (
            <section className={styles.planner}>
              <div className={styles.toolbar}>
                <h2>{selectedDate ? `${shortDate(selectedDate)} 的行程` : "即將到來"}</h2>
                {selectedDate && (
                  <Button variant="ghost" size="sm" onClick={() => setSelectedDate(null)}>
                    顯示近期行程
                  </Button>
                )}
              </div>
              {agenda.length ? (
                <ul className={styles.agenda}>
                  {agenda.slice(0, 4).map((event) => (
                    <li key={event.id}>
                      <NextLink href={`/calendar?date=${event.date}`} className={styles.event}>
                        <time dateTime={event.date}>{shortDate(event.date)}</time>
                        <span className={styles.copy}>
                          <b>{event.title}</b>
                          <span>
                            {event.allDay
                              ? "全天"
                              : `${timeLabel(event.startTime, timeFormat)} – ${timeLabel(event.endTime, timeFormat)}`}
                            {event.place && `　${event.place}`}
                          </span>
                        </span>
                      </NextLink>
                      <AvatarGroup
                        items={participants.filter((person) =>
                          event.participantIds.includes(person.id),
                        )}
                        max={2}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  size="sm"
                  icon="calendar-month-outline"
                  message={selectedDate ? "這天沒有行程。" : "近期沒有安排。"}
                  action={
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="add"
                      href={`/calendar?date=${selectedDate ?? today}&new=1`}
                    >
                      安排行程
                    </Button>
                  }
                />
              )}
            </section>
          ),
          members: (
            <NextLink className={styles.members} href="/settings?section=household&tab=members">
              <AvatarGroup items={participants} max={4} />
              <span>成員</span>
              <span>{participants.length} 位</span>
            </NextLink>
          ),
          categories: breakdown.length > 0 && (
            <section className={styles.breakdown}>
              <div className={styles.toolbar}>
                <h2>支出分類</h2>
                <Text small muted>
                  {currency}
                </Text>
              </div>
              <DonutChart title="各分類支出占比" hideTitle size="sm" data={breakdown} />
            </section>
          ),
        }}
      />
      {editor && (
        <EntryEditor
          entry={editor}
          currency={currency}
          today={today}
          onClose={() => setEditor(null)}
          onSave={async (entry) => {
            const saved = await update(
              editor.id
                ? entries.map((row) => (row.id === entry.id ? entry : row))
                : [entry, ...entries],
            );
            if (saved === false) return false;
            if (entry.date < summary.start) setExpanded(true);
            setFilter("all");
            setEditor(null);
            notify(demo ? "已更新示範帳本，切換後將重設。" : "已儲存紀錄。", "success");
            return true;
          }}
          onRemove={async () => {
            if (await update(entries.filter((row) => row.id !== editor.id)) === false) return false;
            setEditor(null);
            notify("已刪除紀錄。", "info");
            return true;
          }}
        />
      )}
      {!onNotify && toast}
    </div>
  );
}
