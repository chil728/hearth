"use client";

import type { ReactNode } from "react";
import { Badge, GoogleMark, Icon, IconButton } from "../primitives/base";
import styles from "./setup-wizard.module.css";

export type SetupWizardProps = {
  stepIndex: number;
  totalSteps: number;
  direction?: "forward" | "backward";
  onStepSelect?: (index: number) => void;
  stepLabels?: readonly string[];
  title: string;
  description?: string;
  onBack?: () => void;
  backLabel?: string;
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  embedded?: boolean;
  children: ReactNode;
};

export function SetupWizard({
  stepIndex,
  totalSteps,
  direction = "forward",
  onStepSelect,
  stepLabels,
  title,
  description,
  onBack,
  backLabel = "上一步",
  headerLeft,
  headerRight,
  footer,
  wide = false,
  embedded = false,
  children,
}: SetupWizardProps) {
  const Heading = embedded ? "h2" : "h1";
  const Header = embedded ? "div" : "header";
  const Stage = embedded ? "div" : "main";

  return (
    <div className={styles.root} data-embedded={embedded || undefined}>
      <Header className={styles.header}>
        <div className={styles.leftSlot}>
          {onBack ? (
            <IconButton
              icon="chevron-left"
              label={backLabel}
              variant="outline"
              size="md"
              onClick={onBack}
            />
          ) : (
            headerLeft
          )}
        </div>

        <div className={styles.progressGroup}>
          {onStepSelect ? (
            <nav className={styles.progress} aria-label="設定步驟">
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map((stepNumber) => {
                const index = stepNumber - 1;
                const state = index < stepIndex ? "done" : index === stepIndex ? "current" : "todo";
                return (
                  <button
                    key={`step-${stepNumber}`}
                    type="button"
                    className={styles.segmentBtn}
                    aria-label={stepLabels?.[index] ?? `第 ${stepNumber} 步`}
                    aria-current={index === stepIndex ? "step" : undefined}
                    onClick={() => {
                      if (index !== stepIndex) onStepSelect(index);
                    }}
                  >
                    <span className={styles.segment} data-state={state} />
                  </button>
                );
              })}
            </nav>
          ) : (
            <div
              className={styles.progress}
              role="progressbar"
              aria-label="設定進度"
              aria-valuemin={1}
              aria-valuemax={totalSteps}
              aria-valuenow={stepIndex + 1}
              aria-valuetext={`第 ${stepIndex + 1} 步，共 ${totalSteps} 步`}
            >
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map((stepNumber) => (
                <span
                  key={`step-${stepNumber}`}
                  className={styles.segment}
                  data-state={
                    stepNumber - 1 < stepIndex
                      ? "done"
                      : stepNumber - 1 === stepIndex
                        ? "current"
                        : "todo"
                  }
                />
              ))}
            </div>
          )}
          <span className={styles.stepCounter} aria-hidden="true">
            {stepIndex + 1} / {totalSteps}
          </span>
        </div>

        <div className={styles.rightSlot}>{headerRight}</div>
      </Header>

      <Stage className={styles.stage}>
        <div
          key={stepIndex}
          className={styles.inner}
          data-wide={wide || undefined}
          data-dir={direction}
        >
          <div className={styles.heading}>
            <Heading className={styles.title}>{title}</Heading>
            {description && <p className={styles.description}>{description}</p>}
          </div>
          <div className={styles.body}>{children}</div>
          {footer && (
            <div className={styles.footer}>
              <div className={styles.footerInner}>{footer}</div>
            </div>
          )}
        </div>
      </Stage>
    </div>
  );
}

export function SetupRowList({ children }: { children: ReactNode }) {
  return <div className={styles.rowList}>{children}</div>;
}

export function SetupRow({
  label,
  compactControl = false,
  inlineOnMobile = false,
  children,
}: {
  label: string;
  compactControl?: boolean;
  inlineOnMobile?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles.row} data-switch={inlineOnMobile || undefined}>
      <span className={styles.rowLabel}>{label}</span>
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
}: {
  today: string;
  weekStart: "sun" | "mon";
  showWeekends: boolean;
  density: "compact" | "comfortable";
  startHour: number;
  endHour: number;
}) {
  const anchor = new Date(`${today}T00:00:00Z`);
  const offset = (anchor.getUTCDay() + (weekStart === "mon" ? 6 : 0)) % 7;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(anchor);
    date.setUTCDate(date.getUTCDate() - offset + i);
    return date;
  }).filter((date) => showWeekends || ![0, 6].includes(date.getUTCDay()));

  const rangeFmt = new Intl.DateTimeFormat("zh-TW", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const weekdayFmt = new Intl.DateTimeFormat("zh-TW", {
    weekday: "short",
    timeZone: "UTC",
  });
  const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;

  return (
    <section className={styles.weekPreview} aria-label="週曆預覽">
      <div className={styles.previewMeta}>
        <span className={styles.previewRange}>
          {rangeFmt.format(days[0])} – {rangeFmt.format(days[days.length - 1])}
        </span>
        <span className={styles.previewHours}>
          <Icon name="schedule" size="sm" />
          {pad(startHour)} – {pad(endHour)}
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

const CURRENCY_PREFIX: Record<"TWD" | "USD" | "JPY" | "HKD", string> = {
  TWD: "NT$",
  USD: "US$",
  JPY: "¥",
  HKD: "HK$",
};

export function SetupBudgetPreview({
  currency,
  monthlyBudget,
  settlementDay,
}: {
  currency: "TWD" | "USD" | "JPY" | "HKD";
  monthlyBudget: number;
  settlementDay: number;
}) {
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

export function SetupGoogleBlock({
  email,
  linked,
  children,
}: {
  email: string;
  linked: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={styles.googleBlock}>
      <div className={styles.googleIdentity}>
        <div className={styles.googleAccount}>
          <GoogleMark />
          <span className={styles.googleEmail}>{email}</span>
        </div>
        <Badge size="sm" tone={linked ? "success" : "neutral"}>
          {linked ? "已綁定" : "未綁定"}
        </Badge>
      </div>
      {children}
    </div>
  );
}

export function SetupUsernameChecks({ value }: { value: string }) {
  const normalized = value.trim().normalize("NFKC").toLowerCase();
  const hasLength = normalized.length >= 3 && normalized.length <= 24;
  const hasChars = normalized.length > 0 && /^[\p{L}\p{N}_-]+$/u.test(normalized);
  const valid = hasLength && hasChars;

  return (
    <div className={styles.usernameFeedback} aria-live="polite">
      <div className={styles.ruleItem} data-met={hasLength || undefined}>
        {hasLength ? (
          <Icon name="check-circle-outline" size="sm" />
        ) : (
          <span className={styles.ruleDot} aria-hidden="true" />
        )}
        <span>長度 3 至 24 個字元</span>
      </div>
      <div className={styles.ruleItem} data-met={hasChars || undefined}>
        {hasChars ? (
          <Icon name="check-circle-outline" size="sm" />
        ) : (
          <span className={styles.ruleDot} aria-hidden="true" />
        )}
        <span>僅限文字、數字、底線或連字號</span>
      </div>
      {valid && (
        <div className={styles.normalizedHandle}>
          <span className={styles.normalizedLabel}>登入用戶名</span>
          <span className={styles.normalizedValue}>{normalized}</span>
        </div>
      )}
    </div>
  );
}
