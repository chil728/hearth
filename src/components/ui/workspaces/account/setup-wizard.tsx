"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Navbar } from "../../composites/layout/navbar";
import { DropdownMenu } from "../../composites/forms/pickers";
import { Badge, Button, GoogleMark, Icon } from "../../primitives/base";
import { LakeJourney } from "../../primitives/lake-journey";
import type { Theme } from "../../primitives/theme";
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
  preview?: boolean;
  previewTheme?: Theme;
  initial?: string;
  feedback?: ReactNode;
  pending?: boolean;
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
  preview = false,
  previewTheme,
  initial,
  feedback,
  pending = false,
  embedded = false,
  children,
}: SetupWizardProps) {
  const Heading = embedded ? "h2" : "h1";
  const Stage = embedded ? "div" : "main";
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previous = useRef(stepIndex);
  useLayoutEffect(() => {
    if (previous.current === stepIndex) return;
    previous.current = stepIndex;
    titleRef.current?.focus({ preventScroll: true });
    if (!embedded) window.scrollTo({ top: 0, behavior: "instant" });
  }, [stepIndex, embedded]);

  const progress = `第 ${stepIndex + 1} 步，共 ${totalSteps} 步`;
  const steps = Array.from({ length: totalSteps }, (_, index) => ({
    label: `${index + 1}. ${stepLabels?.[index] ?? "步驟"}`,
    value: String(index),
  }));

  return (
    <div
      className={styles.root}
      data-embedded={embedded || undefined}
      data-wide={wide || undefined}
      data-theme-preview={preview ? previewTheme : undefined}
    >
      <div className={styles.view}>
        <LakeJourney progress={totalSteps > 1 ? stepIndex / (totalSteps - 1) : 1} initial={initial} />
      </div>
      {(!embedded || headerLeft || headerRight) && (
        <div className={styles.header}>
          <Navbar
            variant="plain"
            leading={headerLeft}
            brand={headerLeft ? undefined : "Hearth"}
            brandHref={preview ? "/" : null}
            actions={headerRight}
          />
        </div>
      )}
      <Stage className={styles.stage}>
        <div className={styles.sheet}>
          {(totalSteps > 1 || preview) && (
            <div className={styles.guide}>
              <div className={styles.summary}>
                {onStepSelect ? (
                  <DropdownMenu
                    size="sm"
                    label={`步驟 ${stepIndex + 1} / ${totalSteps}`}
                    ariaLabel="切換設定步驟"
                    items={steps}
                    onAction={(value) => onStepSelect(Number(value))}
                  />
                ) : (
                  <span aria-hidden="true">{progress}</span>
                )}
                {preview && <span>僅供預覽，變更不會儲存。</span>}
              </div>
              <div
                className={styles.progress}
                role="progressbar"
                aria-label="設定進度"
                aria-valuemin={0}
                aria-valuemax={totalSteps}
                aria-valuenow={stepIndex + 1}
                aria-valuetext={progress}
              >
                {steps.map(({ value }, index) => (
                  <span key={value} data-filled={index <= stepIndex || undefined} />
                ))}
              </div>
            </div>
          )}
          <div key={stepIndex} className={styles.inner} data-dir={direction}>
            <div className={styles.heading}>
              <Heading ref={titleRef} tabIndex={-1} className={styles.title}>{title}</Heading>
              {description && <p className={styles.description}>{description}</p>}
            </div>
            <div className={styles.body} inert={pending}>{children}</div>
            {feedback}
            {(onBack || footer) && (
              <div className={styles.footer}>
                {onBack && (
                  <Button size="lg" variant="ghost" onClick={onBack} disabled={pending}>
                    {backLabel}
                  </Button>
                )}
                {footer}
              </div>
            )}
          </div>
        </div>
      </Stage>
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
        <Badge tone={linked ? "success" : "neutral"}>
          {linked ? "已綁定" : "未綁定"}
        </Badge>
      </div>
      {children}
    </div>
  );
}

export function SetupUsernameChecks({ value, id }: { value: string; id?: string }) {
  const normalized = value.trim().normalize("NFKC").toLowerCase();
  const length = Array.from(normalized).length;
  const hasLength = length >= 3 && length <= 24;
  const hasChars = normalized.length > 0 && /^[\p{L}\p{N}_-]+$/u.test(normalized);
  const valid = hasLength && hasChars;

  return (
    <div id={id} className={styles.usernameFeedback} aria-live="polite">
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
      {valid && value !== normalized && (
        <div className={styles.normalizedHandle}>
          <span>登入用戶名</span>
          <span className={styles.normalizedValue}>{normalized}</span>
        </div>
      )}
    </div>
  );
}
