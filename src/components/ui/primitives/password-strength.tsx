"use client";

import { evaluatePassword } from "@/account-fields";
import { Icon } from "./base";
import styles from "./password-strength.module.css";

export function PasswordStrength({
  value,
  confirmValue,
  showConfirm = false,
  id,
  compact = false,
}: {
  value: string;
  confirmValue?: string;
  showConfirm?: boolean;
  id?: string;
  compact?: boolean;
}) {
  const result = evaluatePassword(value);
  const hasConfirm = showConfirm && typeof confirmValue === "string" && confirmValue.length > 0;
  const matches = hasConfirm && confirmValue === value;

  return (
    <div id={id} className={styles.root} data-compact={compact || undefined} aria-live="polite">
      <div className={styles.meterRow}>
        <div className={styles.meterHead}>
          <span className={styles.meterLabel}>密碼強度</span>
          <span className={styles.meterValue} data-tone={result.tone}>
            {result.label || "尚未輸入"}
          </span>
        </div>
        <meter
          className={styles.srOnly}
          min={0}
          max={4}
          value={result.score}
          aria-label="密碼強度"
        >
          {result.label || "尚未輸入"}
        </meter>
        <div className={styles.bars} aria-hidden="true">
          {[1, 2, 3, 4].map((step) => (
            <span
              key={step}
              className={styles.bar}
              data-active={result.score >= step || undefined}
              data-tone={result.tone}
            />
          ))}
        </div>
      </div>

      <ul className={styles.rules}>
        {result.rules.map((rule) => (
          <li key={rule.id} className={styles.rule} data-met={rule.met || undefined}>
            {rule.met ? (
              <span className={styles.checkIcon} aria-hidden="true">
                <Icon name="check-circle-outline" size="sm" />
              </span>
            ) : (
              <span className={styles.dot} aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
        {showConfirm && (
          <li
            className={styles.rule}
            data-met={hasConfirm && matches ? true : undefined}
            data-mismatch={hasConfirm && !matches ? true : undefined}
          >
            {hasConfirm ? (
              <span className={styles.checkIcon} aria-hidden="true">
                <Icon name={matches ? "check-circle-outline" : "error-outline"} size="sm" />
              </span>
            ) : (
              <span className={styles.dot} aria-hidden="true" />
            )}
            <span>{hasConfirm && !matches ? "兩次密碼輸入不一致" : "兩次密碼輸入相符"}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
