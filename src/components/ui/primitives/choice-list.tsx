"use client";

import { Radio, RadioGroup as AriaRadioGroup } from "react-aria-components";
import { Icon } from "./base";
import styles from "./choice-list.module.css";

export type ChoiceListOption<T extends string = string> = {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
};

export function ChoiceList<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  name,
}: {
  label: string;
  options: readonly ChoiceListOption<T>[];
  value: string;
  onChange: (value: T) => void;
  error?: string;
  name?: string;
}) {
  return (
    <AriaRadioGroup
      aria-label={label}
      name={name}
      value={value}
      onChange={(next) => onChange(next as T)}
      isInvalid={Boolean(error)}
      className={styles.group}
    >
      {options.map((option) => (
        <Radio
          key={option.value}
          value={option.value}
          isDisabled={option.disabled}
          className={styles.option}
        >
          {({ isSelected }) => (
            <>
              <span className={styles.copy}>
                <span className={styles.label}>{option.label}</span>
                {option.description && (
                  <span className={styles.description}>{option.description}</span>
                )}
              </span>
              <span className={styles.indicator} aria-hidden="true">
                {isSelected && <Icon name="check" size="sm" />}
              </span>
            </>
          )}
        </Radio>
      ))}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </AriaRadioGroup>
  );
}
