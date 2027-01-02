"use client";

import { type CalendarEvent, nextOccurrence, occursOn } from "@/domain/calendar";
import { HearthLandscape } from "../../primitives/hearth-landscape";

import { ConfirmDialog, FormActions } from "../../patterns/actions";
import { useDraftStore, useExitPrompt, useUnsavedChanges } from "../../patterns/unsaved-changes";

import { overviewModules } from "@/domain/boards";
import { type BoardEditor, ModuleBoard } from "../../patterns/module-board";
import { parseDate } from "@internationalized/date";
import NextLink from "next/link";
import { useRef, useState, useTransition } from "react";
import { AvatarGroup } from "../../composites/display/avatar-group";
import { Button, Icon, IconButton, Link, Text } from "../../primitives/base";
import type { CalendarParticipant, CalendarCategory } from "./calendar-workspace";
import { timeLabel } from "../../foundations/time";
import { GroupedBarChart, MultiLineChart } from "../../composites/display/charts";
import { Alert, Dialog, EmptyState, type Notify, useToast } from "../../composites/feedback/feedback";
import { Form, SegmentedControl, TextField } from "../../primitives/fields";
import { Stack } from "../../composites/layout/layout";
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
  categories?: readonly CalendarCategory[];
  recordError?: string;
  recordUnconfirmed?: boolean;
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

type EntryDraft = { draft: Entry; amount: string; submittedId: string; original: Entry };

function EntryEditor({
  entry,
  store,
  restored,
  today,
  currency,
  demo,
  recordError,
  recordUnconfirmed,
  conflict,
  onSave,
  onRemove,
  onClose,
}: {
  entry: Entry;
  store: ReturnType<typeof useDraftStore<EntryDraft>>;
  restored?: EntryDraft;
  today: string;
  currency: string;
  demo: boolean;
  recordError?: string;
  recordUnconfirmed?: boolean;
  conflict?: string;
  onSave: (entry: Entry) => boolean | Promise<boolean>;
  onRemove: () => boolean | Promise<boolean>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(restored?.draft ?? entry);
  const [amount, setAmount] = useState(restored?.amount ?? (entry.amount ? String(entry.amount) : ""));
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const saving = useRef(false);
  const submittedId = useRef(restored?.submittedId ?? entry.id);
  const [pending, setPending] = useState(false);
  const dirty =
    draft.kind !== entry.kind ||
    draft.category !== entry.category ||
    draft.date !== entry.date ||
    draft.title !== entry.title ||
    amount !== (entry.amount ? String(entry.amount) : "");
  const changes = {
    pending,
    save: () => store.save({ original: entry, draft, amount, submittedId: submittedId.current }, entry.id),
    discard: () => store.clear(entry.id),
  };
  const exit = useExitPrompt("離開記帳？", changes);
  useUnsavedChanges(dirty || pending, changes);

  function requestClose() {
    if (saving.current) return;
    if (dirty) exit.request(onClose);
    else {
      store.clear(entry.id);
      onClose();
    }
  }

  async function persist(action: () => boolean | Promise<boolean>) {
    if (saving.current || conflict) return;
    saving.current = true;
    setFailed(false);
    setPending(true);
    try {
      if (!(await action())) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  const valid = /^\d{1,9}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0;
  const title = entry.id ? "編輯紀錄" : "記一筆";
  return (
    <Dialog title={title} open onClose={requestClose} pending={pending}>
      <Form
        label={title}
        onSubmit={async (event) => {
          event.preventDefault();
          if (saving.current || deleting || conflict) return;
          setSubmitted(true);
          if (!valid || !draft.date || draft.date > today) return;
          submittedId.current ||= crypto.randomUUID?.() || String(Date.now());
          await persist(() =>
            onSave({
              ...draft,
              id: submittedId.current,
              title: draft.title.trim() || draft.category,
              amount: Number(amount),
            }),
          );
        }}
      >
        <Stack fullWidth gap={24}>
          <div className={styles.entryFields} inert={pending}>
            {restored && <Text small muted>已載入收支草稿</Text>}
            {demo && (
              <Text small muted>
                示範收支不會存入個人帳本。
              </Text>
            )}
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
                submitted && !valid ? "請輸入大於 0 的金額，整數最多 9 位，小數最多 2 位。" : undefined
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
                submitted && (!draft.date || draft.date > today) ? "請選擇今天或更早的日期。" : undefined
              }
            />
          </div>
          {conflict ? (
            <Alert tone="warning">{conflict}</Alert>
          ) : (
            failed && (
              <Alert tone="danger">
                {!recordUnconfirmed && "變更未儲存。"}
                {recordError ?? "請檢查連線後再試一次。"}
              </Alert>
            )
          )}
          <FormActions
            onCancel={requestClose}
            pending={pending}
            disabled={!!conflict}
            onDelete={entry.id && !conflict ? () => setDeleting(true) : undefined}
            submitLabel={entry.id ? "儲存變更" : "儲存"}
          />
        </Stack>
      </Form>
      <ConfirmDialog
        title="刪除紀錄"
        message={`刪除「${entry.title}」後，這筆收支和未儲存的修改都會移除，無法復原。`}
        confirmLabel="確認刪除"
        tone="danger"
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await persist(onRemove);
          setDeleting(false);
        }}
      />
      {exit.dialog}
    </Dialog>
  );
}

export function HouseholdDashboard({
  editorLayout,
  today,
  time,
  events,
  participants,
  categories: calendarCategories,
  recordError,
  recordUnconfirmed,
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
  const [switching, startSwitch] = useTransition();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [localPeriod, setPeriod] = useState<Period>("30");
  const [localPlot, setPlot] = useState<"bars" | "line">("bars");
  const period = controlledPeriod ?? localPeriod;
  const plot = controlledPlot ?? localPlot;
  const [filter, setFilter] = useState("all");
  const store = useDraftStore<EntryDraft>(`entry:${demo ? "demo" : "personal"}:${preferences.currency}`);
  const [editor, setEditor] = useState<{
    entry: Entry; currency: string; demo: boolean; restored?: EntryDraft;
  } | null>(null);
  const [scope, setScope] = useState<"recent" | "period" | "history">("recent");
  const [local, setLocal] = useState(initial);
  const entries = onEntriesChange ? initial : local;
  const update = onEntriesChange ?? setLocal;
  const { notify: localNotify, toast } = useToast();
  const notify = onNotify ?? localNotify;
  const { currency, settlementDay, monthlyBudget } = preferences;
  const current = editor?.entry.id && entries.find((row) => row.id === editor.entry.id);
  const conflict =
    editor && editor.demo !== demo
      ? "帳本已切換，請先核對目前的帳本。"
      : editor && editor.currency !== currency
        ? "帳本幣別已變更。請保留草稿內容，切回原幣別後再修改。"
        : editor?.entry.id &&
            (!current ||
              current.title !== editor.entry.title ||
              current.date !== editor.entry.date ||
              current.kind !== editor.entry.kind ||
              current.category !== editor.entry.category ||
              current.amount !== editor.entry.amount)
          ? current
            ? `這筆紀錄已更新為「${current.title}」，${current.date}，${current.category}，${currency} ${current.amount}。請先核對草稿，再重新開啟紀錄。`
            : "這筆紀錄已移除。請保留草稿內容，關閉後重新記帳。"
          : undefined;
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const summary = summarize(entries, today, period, settlementDay);
  const { income, expense, balance, counts, trend, breakdown, rows } = summary;
  const range = `${shortDate(summary.start)} – ${shortDate(today)}`;
  const periodLabel = periods.find((item) => item.value === period)?.label ?? "期間";
  const tiles = editorLayout?.layout.tiles;
  const balanceHidden = tiles?.some((tile) => tile.id === "balance" && tile.hidden);
  const budgetLeft = Math.round((monthlyBudget - expense) * 100) / 100;
  const weekday = new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-TW", {
    weekday: "narrow",
    timeZone: "UTC",
  });
  const periodPicker = (
    <div className={styles.period}>
      <DropdownMenu
        label={periodLabel}
        items={periods}
        ariaLabel="收支統計期間"
        onAction={(value) => {
          const next = periods.find((item) => item.value === value);
          if (!next || next.value === period) return;
          setPeriod(next.value);
          onPeriodChange?.(next.value);
          setScope("recent");
        }}
      />
      <span className={styles.range}>{range}</span>
    </div>
  );
  const list = (
    scope === "history" ? [...entries].sort((a, b) => b.date.localeCompare(a.date)) : rows
  ).filter((row) => filter === "all" || row.kind === filter);
  const week = Array.from({ length: 7 }, (_, i) => parseDate(today).add({ days: i }).toString());
  const hasEvents = (date: string) => events.some((event) => occursOn(event, date));
  const upcoming = events
    .flatMap((event) => nextOccurrence(event, today, time))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.allDay ? "" : a.startTime).localeCompare(b.allDay ? "" : b.startTime),
    );
  const categoryById = new Map(calendarCategories?.map((category) => [category.id, category]));
  const agenda = selectedDate
    ? events
        .filter((event) => occursOn(event, selectedDate))
        .map((event) => ({ ...event, date: selectedDate }))
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    : upcoming;
  const Chart = plot === "bars" ? GroupedBarChart : MultiLineChart;
  function edit(entry: Entry) {
    const restored = store.read(entry.id);
    setEditor({ currency, demo, entry: restored?.original ?? entry, restored });
  }
  function add() {
    edit({ id: "", title: "", date: today, category: categories.expense[0], amount: 0, kind: "expense" });
  }
  function changeScope(next: typeof scope) {
    setScope(next);
    requestAnimationFrame(() => {
      ledgerRef.current?.focus({ preventScroll: true });
      ledgerRef.current?.scrollIntoView({ block: "start" });
    });
  }

  const addButton = (
    <Button onClick={add} disabled={switching}>
      記一筆
    </Button>
  );
  const ledgerToolbar = (
    <div className={styles.ledgerToolbar}>
      {onDemoChange && (
        <div className={styles.ledgerSwitch} aria-busy={switching}>
          <SegmentedControl
            size="sm"
            label="帳本"
            options={[
              { value: "personal", label: "我的帳本" },
              { value: "demo", label: "示範帳本" },
            ]}
            value={demo ? "demo" : "personal"}
            onChange={(next) => {
              if (!editor && !switching) startSwitch(() => onDemoChange(next === "demo"));
            }}
          />
          {(switching || demo) && (
            <Text small muted>
              {switching ? "正在切換帳本…" : "僅收支為示範資料，切換帳本會重設示範收支。"}
            </Text>
          )}
        </div>
      )}
      {periodPicker}
      <div className={styles.ledgerActions}>
        <IconButton label="記帳偏好" icon="settings-outline" href="/settings?section=accounting" />
        {addButton}
      </div>
    </div>
  );

  return (
    <div className={styles.root}>
      {!editorLayout?.editing && balanceHidden && <div className={styles.scope}>{ledgerToolbar}</div>}
      <ModuleBoard
        modules={overviewModules}
        editor={editorLayout}
        content={{
          balance: (
            <section className={styles.money} aria-label={embedded && demo ? "示範收支" : "個人收支"}>
              {ledgerToolbar}
              <dl className={styles.metrics}>
                <div className={styles.balance}>
                  <dt>收支結餘</dt>
                  <dd>
                    {money.formatToParts(balance).map((part) =>
                      part.type === "currency" ? (
                        <span className={styles.currency} key={part.type}>
                          {part.value}
                        </span>
                      ) : (
                        part.value
                      ),
                    )}
                  </dd>
                </div>
                <div className={styles.total}>
                  <dt>
                    <span className={styles.income} aria-hidden />
                    收入 <span className={styles.count}>{counts.income} 筆</span>
                  </dt>
                  <dd>
                    {income > 0 && "+"}
                    {money.format(income)}
                  </dd>
                </div>
                <div className={styles.total}>
                  <dt>
                    <span className={styles.expense} aria-hidden />
                    支出 <span className={styles.count}>{counts.expense} 筆</span>
                  </dt>
                  <dd>
                    {expense > 0 && "−"}
                    {money.format(expense)}
                  </dd>
                </div>
              </dl>
              {period === "cycle" && monthlyBudget > 0 && (
                <div className={styles.budget} data-over={budgetLeft < 0 || undefined}>
                  <span>本期預算 {money.format(monthlyBudget)}</span>
                  <strong>
                    {budgetLeft < 0 ? "已超出" : "剩餘"} {money.format(Math.abs(budgetLeft))}
                  </strong>
                </div>
              )}
            </section>
          ),
          trend: rows.length > 0 && (
            <section className={styles.trend}>
              <div className={styles.toolbar}>
                <h2 className={styles.heading}>每日收支</h2>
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
          records: !entries.length ? (
            <div className={styles.emptyWrap}>
              <EmptyState
                illustration={<HearthLandscape />}
                title="還沒有收支紀錄"
              />
            </div>
          ) : (
            <section ref={ledgerRef} tabIndex={-1} className={styles.ledger} aria-label="收支明細">
              <div className={styles.toolbar}>
                <div className={styles.ledgerTitle}>
                  <h2 className={styles.heading}>
                    {scope === "history" ? "跨期收支" : scope === "period" ? "本期收支" : "近期收支"}
                  </h2>
                  <Text muted small>
                    {scope === "recent" && list.length > 5 ? `5 / ${list.length}` : list.length} 筆
                  </Text>
                </div>
                <div className={styles.ledgerFilter}>
                  <SegmentedControl
                    size="sm"
                    fullWidth
                    label="明細類型"
                    options={[{ value: "all", label: "全部" }, ...kinds]}
                    value={filter}
                    onChange={setFilter}
                  />
                </div>
              </div>
              {list.length ? (
                <ul className={styles.records}>
                  {(scope === "recent" ? list.slice(0, 5) : list).map((entry) => (
                    <li key={entry.id}>
                      <button
                        className={styles.record}
                        type="button"
                        aria-label={`編輯${entry.title}`}
                        aria-describedby={`record-${entry.id}`}
                        disabled={switching}
                        onClick={() => edit(entry)}
                      >
                        <time dateTime={entry.date} aria-hidden>
                          {scope === "history" ? entry.date.replaceAll("-", "/") : shortDate(entry.date)}
                        </time>
                        <span className={styles.itemTitle}>{entry.title}</span>
                        <span className={styles.sr} id={`record-${entry.id}`}>
                          {entry.date}，{entry.kind === "income" ? "收入" : "支出"}，{entry.category}，
                          {money.format(entry.amount)}
                        </span>
                        <span className={styles.category}>{entry.category}</span>
                        <strong data-kind={entry.kind}>
                          {entry.kind === "income" ? "+" : "−"}
                          {money.format(entry.amount)}
                        </strong>
                        <span className={styles.edit}>
                          <Icon name="edit-outline" size="sm" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  size="sm"
                  icon="account-balance-wallet-outline"
                  message={
                    rows.length || scope === "history" ? "沒有符合的收支紀錄。" : "這段期間沒有收支。"
                  }
                  action={
                    filter !== "all" && (rows.length || scope === "history") ? (
                      <Button variant="outline" size="sm" onClick={() => setFilter("all")}>
                        清除篩選
                      </Button>
                    ) : undefined
                  }
                />
              )}
              {(scope !== "recent" || list.length > 5 || entries.length > rows.length) && (
                <div className={styles.scopeActions}>
                  {scope === "recent" && list.length > 5 && (
                    <Button size="sm" variant="ghost" onClick={() => changeScope("period")}>
                      查看本期全部
                    </Button>
                  )}
                  {scope !== "recent" && (
                    <Button size="sm" variant="ghost" onClick={() => changeScope("recent")}>
                      {scope === "history" ? "返回近期收支" : "收合"}
                    </Button>
                  )}
                  {scope !== "history" && entries.length > rows.length && (
                    <Button size="sm" variant="ghost" onClick={() => changeScope("history")}>
                      查看跨期收支
                    </Button>
                  )}
                </div>
              )}
            </section>
          ),
          calendar: (
            <section className={styles.planner} aria-label="行程">
              <div className={styles.toolbar}>
                <h2 className={styles.heading}>行事曆</h2>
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
                <span className={styles.weekRange}>
                  {shortDate(week[0])} – {shortDate(week[6])}
                </span>
                {week.map((date) => (
                  <button
                    key={date}
                    type="button"
                    aria-label={`查看 ${shortDate(date)} 的行程`}
                    aria-pressed={date === (selectedDate ?? today)}
                    data-busy={hasEvents(date) || undefined}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span>{weekday.format(new Date(date))}</span>
                    <strong>{parseDate(date).day}</strong>
                  </button>
                ))}
              </div>
            </section>
          ),
          agenda: (
            <section className={styles.planner}>
              <div className={styles.toolbar}>
                <h2 className={styles.heading}>
                  {selectedDate ? `${shortDate(selectedDate)} 的行程` : "即將到來"}
                </h2>
                {selectedDate && (
                  <Button variant="ghost" size="sm" onClick={() => setSelectedDate(null)}>
                    顯示近期行程
                  </Button>
                )}
              </div>
              {agenda.length ? (
                <ul className={styles.agenda}>
                  {agenda.slice(0, 4).map((event) => {
                    const category = categoryById.get(event.categoryId);
                    return (
                      <li key={event.id}>
                        <NextLink href={`/calendar?date=${event.date}`} className={styles.event}>
                          <time dateTime={event.date}>
                            {event.date === today
                              ? "今天"
                              : event.date === week[1]
                                ? "明天"
                                : shortDate(event.date)}
                          </time>
                          <span className={styles.copy}>
                            <b>
                              {category && (
                                <span
                                  className={styles.marker}
                                  style={{ backgroundColor: category.color }}
                                >
                                  <span className={styles.sr}>{category.label}</span>
                                </span>
                              )}
                              {event.title}
                            </b>
                            <span className={styles.eventDetails}>
                              <span>
                                {event.allDay
                                  ? "全天"
                                  : `${timeLabel(event.startTime, timeFormat)} – ${timeLabel(event.endTime, timeFormat)}`}
                              </span>
                              {event.place && <span>{event.place}</span>}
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
                    );
                  })}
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
                <h2 className={styles.heading}>支出分類</h2>
                <Text small muted>
                  {currency}
                </Text>
              </div>
              <ul className={styles.categories}>
                {breakdown.map(({ label, value }) => {
                  const share = (value / expense) * 100;
                  return (
                    <li key={label}>
                      <span>{label}</span>
                      <span className={styles.meter} aria-hidden>
                        <span className={styles.share} style={{ width: `${share}%` }} />
                      </span>
                      <strong>{money.format(value)}</strong>
                      <span className={styles.count}>{share < 1 ? "<1" : Math.round(share)}%</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ),
        }}
      />
      {editor && (
        <EntryEditor
          entry={editor.entry}
          restored={editor.restored}
          store={store}
          demo={editor.demo}
          recordError={recordError}
          recordUnconfirmed={recordUnconfirmed}
          conflict={conflict}
          currency={editor.currency}
          today={today}
          onClose={() => setEditor(null)}
          onSave={async (entry) => {
            const saved = await update(
              editor.entry.id
                ? entries.map((row) => (row.id === entry.id ? entry : row))
                : [entry, ...entries.filter((row) => row.id !== entry.id)],
            );
            if (saved === false) return false;
            if (entry.date < summary.start) setScope("history");
            if (!editor.entry.id && filter !== "all" && filter !== entry.kind) setFilter("all");
            store.clear(editor.entry.id);
            setEditor(null);
            notify(demo ? "已更新示範收支。" : "已儲存紀錄。", "success");
            return true;
          }}
          onRemove={async () => {
            if ((await update(entries.filter((row) => row.id !== editor.entry.id))) === false)
              return false;
            store.clear(editor.entry.id);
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
