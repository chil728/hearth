"use client";

import type { ReactNode } from "react";
import { IconButton } from "../primitives/base";
import styles from "./setup-wizard.module.css";

export type SetupWizardProps = {
  stepIndex: number;
  totalSteps: number;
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

        <div className={styles.rightSlot}>{headerRight}</div>
      </Header>

      <Stage className={styles.stage}>
        <div className={styles.inner} data-wide={wide || undefined}>
          <div className={styles.heading}>
            <Heading className={styles.title}>{title}</Heading>
            {description && <p className={styles.description}>{description}</p>}
          </div>
          <div className={styles.body}>{children}</div>
          {footer && <div className={styles.footer}>{footer}</div>}
        </div>
      </Stage>
    </div>
  );
}
