"use client";

import { type ReactNode, useState } from "react";
import { Alert, Dialog } from "../../composites/feedback/feedback";
import { Stack } from "../../composites/layout/layout";
import { FormActions } from "../../patterns/actions";
import { useExitPrompt, useUnsavedChanges } from "../../patterns/unsaved-changes";
import { useSettingsDraft } from "./settings-workspace-draft";
import { shortDate, summarize } from "@/domain/ledger";
import type { PreferencePatch } from "@/domain/preferences";
import { NumberField } from "../../composites/forms/inputs";
import { Select } from "../../composites/forms/pickers";
import { Button, Icon, IconButton, Text } from "../../primitives/base";
import { SegmentedControl, Switch } from "../../primitives/fields";
import styles from "./preference-fields.module.css";

type CalendarValues = Pick<NonNullable<PreferencePatch["calendar"]>,
  "weekStart" | "showWeekends" | "density" | "startHour" | "endHour">;
type AccountingValues = Pick<NonNullable<PreferencePatch["accounting"]>,
  "currency" | "settlementDay" | "monthlyBudget">;

type FieldProps<T> = {
  value: T;
  onChange: (changes: Partial<T>) => void;
};

const WEEK_START_OPTIONS = [
  { value: "sun", label: "週日" },
  { value: "mon", label: "週一" },
] as const;

const DENSITY_OPTIONS = [
  { value: "compact", label: "精簡" },
  { value: "comfortable", label: "標準" },
] as const;

const START_HOURS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((h) => ({
  value: String(h),
  label: `${String(h).padStart(2, "0")}:00`,
}));

const END_HOURS = [17, 18, 19, 20, 21, 22, 23].map((h) => ({
  value: String(h),
  label: `${String(h).padStart(2, "0")}:00`,
}));

export const CURRENCY_OPTIONS = [
  { value: "TWD", label: "新台幣（TWD）" },
  { value: "USD", label: "美元（USD）" },
  { value: "JPY", label: "日圓（JPY）" },
  { value: "HKD", label: "港幣（HKD）" },
] as const;

export function SetupRowList({ children }: { children: ReactNode }) {
  return <div className={styles.rowList}>{children}</div>;
}

export function SetupRow({
  label,
  hint,
  compactControl = false,
  inlineOnMobile = false,
  children,
}: {
  label: string;
  hint?: string;
  compactControl?: boolean;
  inlineOnMobile?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles.row} data-inline={inlineOnMobile || undefined}>
      <span className={styles.rowLabel}>{label}</span>
      <div className={styles.rowControl} data-shrink={compactControl || undefined}>
        {children}
      </div>
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}

export function SetupTimePair({ children }: { children: ReactNode }) {
  return <div className={styles.timeGrid}>{children}</div>;
}

export function SetupWeekPreview({
  today,
  weekStart,
  showWeekends,
  density,
  startHour,
  endHour,
  language = "zh-Hant",
  timeFormat = "24h",
}: CalendarValues & {
  today: string;
  language?: "zh-Hant" | "en";
  timeFormat?: "12h" | "24h";
}) {
  const locale = language === "en" ? "en-US" : "zh-TW";
  const anchor = new Date(`${today}T00:00:00Z`);
  const offset = (anchor.getUTCDay() + (weekStart === "mon" ? 6 : 0)) % 7;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(anchor);
    date.setUTCDate(date.getUTCDate() - offset + i);
    return date;
  }).filter((date) => showWeekends || ![0, 6].includes(date.getUTCDay()));

  const rangeFmt = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const weekdayFmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  const hour = (h: number) => timeFormat === "24h"
    ? `${String(h).padStart(2, "0")}:00`
    : `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

  return (
    <section className={styles.weekPreview} aria-label="週曆預覽">
      <div className={styles.previewMeta}>
        <span className={styles.previewRange}>
          {rangeFmt.format(days[0])} – {rangeFmt.format(days[days.length - 1])}
        </span>
        <span className={styles.previewHours}>
          <Icon name="schedule" size="sm" />
          {hour(startHour)} – {hour(endHour)}
        </span>
      </div>
      <div className={styles.weekStrip} data-compact={density === "compact" || undefined}>
        {days.map((date) => (
          <div key={date.getUTCDay()} className={styles.weekDay}>
            <span>{weekdayFmt.format(date)}</span>
            <time
              className={styles.weekDate}
              dateTime={date.toISOString().slice(0, 10)}
              aria-current={date.getTime() === anchor.getTime() ? "date" : undefined}
            >
              {date.getUTCDate()}
            </time>
          </div>
        ))}
      </div>
    </section>
  );
}

export const CURRENCY_PREFIX: Record<AccountingValues["currency"], string> = {
  TWD: "NT$",
  USD: "US$",
  JPY: "¥",
  HKD: "HK$",
};

type CalendarPrefs = NonNullable<PreferencePatch["calendar"]>;

export function CalendarPreferenceEditor({
  value, today, language, timeFormat, onSave,
}: {
  value: CalendarPrefs;
  today: string;
  language?: "zh-Hant" | "en";
  timeFormat?: "12h" | "24h";
  onSave: (prefs: CalendarPrefs) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const draft = useSettingsDraft(value, !pending, "calendar");
  const changes = { save: draft.keep, discard: draft.clear, pending };
  const exit = useExitPrompt("離開行事曆偏好？", changes);
  useUnsavedChanges(open && (draft.dirty || pending), changes);

  function close() {
    draft.discard();
    setFailed(false);
    setOpen(false);
  }
  function requestClose() {
    if (pending) return;
    if (draft.dirty) exit.request(close);
    else {
      draft.clear();
      close();
    }
  }
  async function save() {
    if (pending || !draft.dirty || draft.conflicts.length) return;
    setPending(true);
    try {
      if (await onSave(draft.draft)) {
        draft.commit();
        setOpen(false);
      } else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <IconButton label="行事曆偏好設定" icon="settings-outline" aria-haspopup="dialog" onClick={() => {
        draft.resume();
        setFailed(false);
        setOpen(true);
      }} />
      <Dialog
        title="編輯行事曆偏好"
        open={open}
        pending={pending}
        onClose={requestClose}
        footer={
          <FormActions
            onCancel={requestClose}
            onConfirm={save}
            disabled={!draft.dirty || !!draft.conflicts.length}
            pending={pending}
            submitLabel="儲存變更"
          />
        }
      >
        <Stack fullWidth gap={16}>
          {draft.resumed && <Text small muted>已載入行事曆偏好草稿</Text>}
          <div inert={pending} className={styles.fields}>
            <CalendarPreferences
              value={draft.draft}
              onChange={draft.change}
              today={today}
              language={language}
              timeFormat={timeFormat}
            />
          </div>
          {draft.conflicts.length ? (
            <>
              <Alert tone="warning">其他分頁也修改了相同欄位。</Alert>
              <Stack direction="row" gap={8}>
                <Button variant="secondary" onClick={() => draft.resolve(true)}>採用最新值</Button>
                <Button tone="warning" onClick={() => draft.resolve(false)}>保留我的修改</Button>
              </Stack>
            </>
          ) : failed && <Alert tone="danger">偏好未儲存，請核對設定後再試一次。</Alert>}
        </Stack>
      </Dialog>
      {exit.dialog}
    </>
  );
}

export function CalendarPreferences({
  value,
  onChange,
  today,
  language,
  timeFormat,
}: FieldProps<CalendarValues> & {
  today?: string;
  language?: "zh-Hant" | "en";
  timeFormat?: "12h" | "24h";
}) {
  return (
    <div className={styles.fields}>
      {today && (
        <SetupWeekPreview {...value} today={today} language={language} timeFormat={timeFormat} />
      )}
      <SetupRowList>
        <div className={styles.choices}>
          <div data-setting="weekStart">
            <SetupRow label="每週起始日">
              <SegmentedControl
                fullWidth
                label="每週起始日"
                options={WEEK_START_OPTIONS}
                value={value.weekStart}
                onChange={(weekStart) => onChange({ weekStart })}
              />
            </SetupRow>
          </div>
          <div data-setting="density">
            <SetupRow label="時間格密度">
              <SegmentedControl
                fullWidth
                label="時間格密度"
                options={DENSITY_OPTIONS}
                value={value.density}
                onChange={(density) => onChange({ density })}
              />
            </SetupRow>
          </div>
        </div>
        <SetupTimePair>
          <div data-setting="startHour">
            <Select
              label="開始時間"
              value={String(value.startHour)}
              options={START_HOURS}
              onChange={(next) => next && onChange({ startHour: Number(next) })}
            />
          </div>
          <div data-setting="endHour">
            <Select
              label="結束時間"
              value={String(value.endHour)}
              options={END_HOURS}
              onChange={(next) => next && onChange({ endHour: Number(next) })}
            />
          </div>
        </SetupTimePair>
        <div data-setting="showWeekends">
          <Switch
            label="顯示週末"
            checked={value.showWeekends}
            onChange={(event) => onChange({ showWeekends: event.target.checked })}
          />
        </div>
      </SetupRowList>
    </div>
  );
}

export function AccountingPreferences({ value, onChange, today }: FieldProps<AccountingValues> & { today?: string }) {
  const period = today
    ? `本期至今 ${shortDate(summarize([], today, "cycle", value.settlementDay).start)} – ${shortDate(today)}`
    : undefined;
  return (
    <SetupRowList>
      <div data-setting="currency">
        <Select
          label="主要幣別"
          description="切換幣別不會換算原有紀錄。"
          value={value.currency}
          options={CURRENCY_OPTIONS}
          onChange={(next) => {
            const currency = CURRENCY_OPTIONS.find((item) => item.value === next)?.value;
            if (currency) onChange({ currency });
          }}
        />
      </div>
      <div className={styles.budgetGrid}>
        <div data-setting="monthlyBudget">
          <NumberField
            fullWidth
            label="每月個人預算"
            description="設為 0 表示不限額。"
            min={0}
            max={500000}
            step={1000}
            value={value.monthlyBudget}
            onChange={(amount) => {
              if (Number.isFinite(amount)) onChange({ monthlyBudget: Math.max(0, Math.min(500000, Math.round(amount))) });
            }}
          />
        </div>
        <div data-setting="settlementDay">
          <NumberField
            fullWidth
            label="每月結算日"
            description={period}
            min={1}
            max={28}
            step={1}
            value={value.settlementDay}
            onChange={(day) => {
              if (Number.isFinite(day)) onChange({ settlementDay: Math.max(1, Math.min(28, Math.round(day))) });
            }}
          />
        </div>
      </div>
    </SetupRowList>
  );
}
