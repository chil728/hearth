"use client";

import type { ReactNode } from "react";
import type { PreferencePatch } from "@/domain/preferences";
import { NumberField } from "../../composites/forms/inputs";
import { Select } from "../../composites/forms/pickers";
import { Icon } from "../../primitives/base";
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

const CURRENCY_OPTIONS = [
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
      {hint && <span className={styles.hint}>{hint}</span>}
      <div className={styles.rowControl} data-shrink={compactControl || undefined}>
        {children}
      </div>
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

export function SetupBudgetPreview({
  currency,
  monthlyBudget,
  settlementDay,
}: AccountingValues) {
  const formatted = `${CURRENCY_PREFIX[currency]}${monthlyBudget.toLocaleString("zh-TW")}`;
  return (
    <div className={styles.budgetPreview}>
      <div className={styles.budgetBlock}>
        <span className={styles.budgetLabel}>每月個人預算</span>
        <strong className={styles.budgetValue} data-accent={monthlyBudget > 0 || undefined}>
          {monthlyBudget > 0 ? formatted : "未設定"}
        </strong>
      </div>
      <div className={styles.budgetBlock} data-align="end">
        <span className={styles.budgetLabel}>結算日期</span>
        <strong className={styles.settlementValue}>每月 {settlementDay} 日</strong>
      </div>
    </div>
  );
}


export function calendarPreferenceRows({ value, onChange }: FieldProps<CalendarValues>) {
  return [
    {
      id: "calendar-week-start",
      keywords: "每週起始日 週日 週一 行事曆 week start",
      node: (
        <SetupRow key="calendar-week-start" label="每週起始日" inlineOnMobile>
          <SegmentedControl
            fullWidth
            label="每週起始日"
            options={WEEK_START_OPTIONS}
            value={value.weekStart}
            onChange={(weekStart) => onChange({ weekStart })}
          />
        </SetupRow>
      ),
    },
    {
      id: "calendar-weekends",
      keywords: "顯示週末 週六 週日 行事曆 weekends",
      node: (
        <SetupRow key="calendar-weekends" label="顯示週末" compactControl inlineOnMobile>
          <Switch
            label="顯示週末"
            hideLabel
            checked={value.showWeekends}
            onChange={(event) => onChange({ showWeekends: event.target.checked })}
          />
        </SetupRow>
      ),
    },
    {
      id: "calendar-density",
      keywords: "時間格密度 精簡 標準 高度 行事曆 density",
      node: (
        <SetupRow key="calendar-density" label="時間格密度" inlineOnMobile>
          <SegmentedControl
            fullWidth
            label="時間格密度"
            options={DENSITY_OPTIONS}
            value={value.density}
            onChange={(density) => onChange({ density })}
          />
        </SetupRow>
      ),
    },
    {
      id: "calendar-hours",
      keywords: "顯示時間區間 開始時間 結束時間 行事曆 hours",
      node: (
        <SetupRow key="calendar-hours" label="顯示時間區間">
          <SetupTimePair>
            <Select
              label="開始時間"
              value={String(value.startHour)}
              options={START_HOURS}
              onChange={(next) => next && onChange({ startHour: Number(next) })}
            />
            <Select
              label="結束時間"
              value={String(value.endHour)}
              options={END_HOURS}
              onChange={(next) => next && onChange({ endHour: Number(next) })}
            />
          </SetupTimePair>
        </SetupRow>
      ),
    },
  ];
}

export function accountingPreferenceRows({ value, onChange }: FieldProps<AccountingValues>) {
  return [
    {
      id: "accounting-currency",
      keywords: "主要幣別 貨幣 新台幣 美元 日圓 港幣 記帳 currency",
      node: (
        <SetupRow key="accounting-currency" label="主要幣別" hint="切換幣別不會換算原有紀錄。">
          <Select
            label="主要幣別"
            hideLabel
            value={value.currency}
            options={CURRENCY_OPTIONS}
            onChange={(next) => {
              const currency = CURRENCY_OPTIONS.find((option) => option.value === next)?.value;
              if (currency) onChange({ currency });
            }}
          />
        </SetupRow>
      ),
    },
    {
      id: "accounting-settlement-day",
      keywords: "每月結算日 記帳週期 結算日 settlement",
      node: (
        <SetupRow key="accounting-settlement-day" label="每月結算日" inlineOnMobile>
          <NumberField
            hideLabel
            fullWidth
            label="每月結算日"
            min={1}
            max={28}
            step={1}
            value={value.settlementDay}
            onChange={(day) => {
              if (Number.isFinite(day)) onChange({ settlementDay: Math.max(1, Math.min(28, Math.round(day))) });
            }}
          />
        </SetupRow>
      ),
    },
    {
      id: "accounting-budget",
      keywords: "每月個人預算 預算上限 支出 記帳 budget",
      node: (
        <SetupRow key="accounting-budget" label="每月個人預算" hint="輸入 0 可取消預算上限。" inlineOnMobile>
          <NumberField
            hideLabel
            fullWidth
            label="每月個人預算"
            min={0}
            max={500000}
            step={1000}
            value={value.monthlyBudget}
            onChange={(amount) => {
              if (Number.isFinite(amount)) onChange({ monthlyBudget: Math.max(0, Math.min(500000, Math.round(amount))) });
            }}
          />
        </SetupRow>
      ),
    },
  ];
}

export function CalendarPreferences({ value, onChange, today }: FieldProps<CalendarValues> & { today: string }) {
  return (
    <div className={styles.fields}>
      <SetupWeekPreview {...value} today={today} />
      <SetupRowList>{calendarPreferenceRows({ value, onChange }).map((row) => row.node)}</SetupRowList>
    </div>
  );
}

export function AccountingPreferences(props: FieldProps<AccountingValues>) {
  return (
    <div className={styles.fields}>
      <SetupBudgetPreview {...props.value} />
      <SetupRowList>{accountingPreferenceRows(props).map((row) => row.node)}</SetupRowList>
    </div>
  );
}
