"use client";

import {
  type CSSProperties,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { Icon, IconButton, type IconName, type Size } from "./base";
import { Tooltip } from "./tooltip";
import styles from "./fields.module.css";

export type FieldLayout = "stack" | "inline";

type FieldProps<T extends "input" | "textarea"> = Omit<
  ComponentProps<T>,
  "className" | "style" | "size" | "children" | "type" | "list"
> & {
  label: string;
  labelAction?: ReactNode;
  size?: Size;
  layout?: FieldLayout;
  error?: string;
};

type Option = { label: string; value: string; disabled?: boolean };

export function Form({
  label,
  onSubmit,
  ...props
}: Omit<ComponentProps<"form">, "className" | "style"> & { label: string }) {
  return (
    <form
      autoComplete="off"
      {...props}
      noValidate
      aria-label={label}
      className={styles.form}
      onSubmit={(event) => {
        const form = event.currentTarget;
        const origin = document.activeElement;
        onSubmit?.(event);
        if (!event.defaultPrevented) return;
        // Wait for field errors to be rendered before moving keyboard focus.
        requestAnimationFrame(() => {
          if (!form.isConnected || document.activeElement !== origin) return;
          const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]');
          const target = invalid?.matches('input,textarea,button,[tabindex="0"]')
            ? invalid
            : invalid?.querySelector<HTMLElement>('input:not([type="hidden"]),button,[tabindex="0"]');
          target?.focus();
        });
      }}
    />
  );
}

function Field({
  id,
  label,
  labelAction,
  size,
  layout = "stack",
  error,
  children,
}: {
  id: string;
  label: string;
  labelAction?: ReactNode;
  size: Size;
  layout?: FieldLayout;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={styles.field}
      data-size={size}
      data-layout={layout === "inline" ? "inline" : undefined}
    >
      {labelAction ? (
        <div className={styles.labelRow}>
          <label htmlFor={id}>{label}</label>
          {labelAction}
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      {children}
      {error && (
        <span id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

function validation(id: string, error?: string, description?: string) {
  return error ? { "aria-invalid": true, "aria-describedby": [`${id}-error`, description].filter(Boolean).join(" ") } : {};
}

export function TextField({
  label,
  labelAction,
  error,
  valid,
  size = "md",
  layout = "stack",
  type = "text",
  revealable = false,
  id,
  ...props
}: FieldProps<"input"> & {
  type?: "text" | "email" | "tel" | "url" | "password";
  revealable?: boolean;
  valid?: boolean;
}) {
  const uid = useId();
  const inputId = id ?? uid;
  const [revealed, setRevealed] = useState(false);
  const canReveal = type === "password" && revealable;
  const showValid = valid && !error && !props.disabled;

  if (canReveal || valid !== undefined) {
    const toggleLabel = `${revealed ? "隱藏" : "顯示"}${label}`;
    return (
      <Field
        label={label}
        labelAction={labelAction}
        id={inputId}
        size={size}
        layout={layout}
        error={error}
      >
        <div
          className={styles.passwordWrap}
          data-disabled={props.disabled || undefined}
          data-valid={showValid || undefined}
        >
          <input
            autoComplete="off"
            {...props}
            className={styles.passwordInput}
            id={inputId}
            type={canReveal && revealed ? "text" : type}
            {...validation(inputId, error, props["aria-describedby"])}
          />
          {showValid && (
            <span className={styles.validMark} aria-hidden="true">
              <Icon name="check" size="sm" />
            </span>
          )}
          {canReveal && (
            <IconButton
              label={toggleLabel}
              icon={revealed ? "visibility-off-outline" : "visibility-outline"}
              aria-pressed={revealed}
              disabled={props.disabled}
              onClick={() => setRevealed((prev) => !prev)}
            />
          )}
        </div>
      </Field>
    );
  }

  return (
    <Field
      label={label}
      labelAction={labelAction}
      id={inputId}
      size={size}
      layout={layout}
      error={error}
    >
      <input
        autoComplete="off"
        {...props}
        className={styles.input}
        id={inputId}
        type={type}
        {...validation(inputId, error, props["aria-describedby"])}
      />
    </Field>
  );
}

export function TextArea({
  label,
  labelAction,
  error,
  size = "md",
  layout = "stack",
  id,
  ...props
}: FieldProps<"textarea">) {
  const uid = useId();
  const inputId = id ?? uid;
  return (
    <Field
      label={label}
      labelAction={labelAction}
      id={inputId}
      size={size}
      layout={layout}
      error={error}
    >
      <textarea
        autoComplete="off"
        rows={3}
        {...props}
        className={styles.input}
        id={inputId}
        {...validation(inputId, error, props["aria-describedby"])}
      />
    </Field>
  );
}

type ChoiceProps = Omit<FieldProps<"input">, "error">;

export function Checkbox({ label, size = "md", task, ...props }: ChoiceProps & { task?: boolean }) {
  return (
    <label className={styles.choice} data-size={size} data-task={task || undefined}>
      <span className={styles.check}>
        <input {...props} type="checkbox" />
        <Icon name="check" />
      </span>
      <span className={styles.choiceLabel}>{label}</span>
    </label>
  );
}

export function Switch({
  label,
  hideLabel = false,
  size = "md",
  checked,
  defaultChecked,
  disabled,
  onChange,
  ...props
}: ChoiceProps & { hideLabel?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const [uncontrolled, setUncontrolled] = useState(Boolean(defaultChecked));
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const dragState = useRef<{
    id: number;
    startX: number;
    startChecked: boolean;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const isControlled = checked !== undefined;
  const isChecked = isControlled ? checked : uncontrolled;
  const progress = dragProgress ?? (isChecked ? 1 : 0);

  function commitToggle(next: boolean) {
    const input = inputRef.current;
    if (!input || disabled || next === isChecked) return;
    input.click();
  }

  function handlePointerDown(event: PointerEvent<HTMLSpanElement>) {
    if (disabled || event.button !== 0) return;
    setPressed(true);
    dragState.current = {
      id: event.pointerId,
      startX: event.clientX,
      startChecked: isChecked,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLSpanElement>) {
    const drag = dragState.current;
    const track = trackRef.current;
    if (!drag || !track || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(delta) > 4) {
      drag.moved = true;
      track.setPointerCapture(event.pointerId);
    }
    if (!drag.moved) return;
    const travel = Math.max(12, track.clientWidth - track.clientHeight);
    const base = drag.startChecked ? 1 : 0;
    const next = Math.max(0, Math.min(1, base + delta / travel));
    setDragProgress(next);
  }

  function handlePointerUp(event: PointerEvent<HTMLSpanElement>) {
    const drag = dragState.current;
    const track = trackRef.current;
    setPressed(false);
    if (!drag || drag.id !== event.pointerId) return;
    dragState.current = null;
    if (drag.moved && track?.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }
    if (event.type !== "pointercancel" && drag.moved && dragProgress !== null) {
      suppressClick.current = true;
      const next = dragProgress >= 0.5;
      setDragProgress(null);
      if (next !== drag.startChecked) {
        commitToggle(next);
      }
      requestAnimationFrame(() => {
        suppressClick.current = false;
      });
    } else {
      setDragProgress(null);
    }
  }

  return (
    <label className={styles.choice} data-size={size} data-hide-label={hideLabel || undefined}>
      <span
        ref={trackRef}
        className={styles.toggleWrap}
        data-checked={isChecked || undefined}
        data-pressed={pressed || undefined}
        data-dragging={dragProgress !== null || undefined}
        data-disabled={disabled || undefined}
        style={{ "--switch-progress": progress } as CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <input
          {...props}
          ref={inputRef}
          type="checkbox"
          role="switch"
          checked={isControlled ? checked : undefined}
          defaultChecked={isControlled ? undefined : defaultChecked}
          disabled={disabled}
          aria-checked={isChecked}
          className={styles.toggleInput}
          onClick={(event) => {
            if (event.isTrusted && suppressClick.current) {
              event.preventDefault();
            }
          }}
          onChange={(event) => {
            if (!isControlled) setUncontrolled(event.target.checked);
            onChange?.(event);
          }}
        />
        <span className={styles.toggleThumb} aria-hidden="true" />
      </span>
      <span className={hideLabel ? styles.srOnly : styles.choiceLabel}>{label}</span>
    </label>
  );
}

export function RadioGroup({
  label,
  options,
  value,
  onChange,
  size = "md",
  name,
}: {
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  size?: Size;
  name?: string;
}) {
  const uid = useId();
  return (
    <fieldset className={styles.group} data-size={size}>
      <legend>{label}</legend>
      <div>
        {options.map((item) => (
          <label key={item.value} className={styles.choice}>
            <input
              type="radio"
              name={name ?? uid}
              checked={value === item.value}
              value={item.value}
              disabled={item.disabled}
              onChange={() => onChange(item.value)}
            />
            <span className={styles.choiceLabel}>{item.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function rubberBand(value: number, min: number, max: number) {
  if (value < min) return min + (value - min) * 0.22;
  if (value > max) return max + (value - max) * 0.22;
  return value;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
  fullWidth = false,
}: {
  label: string;
  options: readonly { label: string; value: T; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  size?: Size;
  fullWidth?: boolean;
}) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startIndex: number;
    slotWidth: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const activeOffset = dragIndex ?? selectedIndex;
  const highlightedIndex = Math.max(
    0,
    Math.min(options.length - 1, Math.round(activeOffset)),
  );

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || options.length < 2) return;
    const root = rootRef.current;
    if (!root) return;
    const rect = root.getBoundingClientRect();
    const slotWidth = root.querySelector("label")?.getBoundingClientRect().width ?? rect.width / options.length;
    if (slotWidth <= 0) return;

    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startIndex: selectedIndex,
      slotWidth,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const root = rootRef.current;
    if (!drag || !root || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(delta) > 5) {
      drag.moved = true;
      root.setPointerCapture(event.pointerId);
    }
    if (!drag.moved) return;
    const raw = drag.startIndex + delta / drag.slotWidth;
    setDragIndex(rubberBand(raw, 0, options.length - 1));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const root = rootRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (drag.moved && root?.hasPointerCapture(event.pointerId)) {
      root.releasePointerCapture(event.pointerId);
    }
    if (event.type!=="pointercancel" && drag.moved && dragIndex !== null) {
      suppressClick.current = true;
      const targetIndex = Math.max(0, Math.min(options.length - 1, Math.round(dragIndex)));
      setDragIndex(null);
      const nextOption = options[targetIndex];
      if (nextOption && nextOption.value !== value) {
        onChange(nextOption.value);
      }
      requestAnimationFrame(() => {
        suppressClick.current = false;
      });
    } else {
      setDragIndex(null);
    }
  }

  return (
    <div
      ref={rootRef}
      className={styles.segments}
      data-size={size}
      data-full={fullWidth || undefined}
      data-dragging={dragIndex !== null || undefined}
      role="radiogroup"
      aria-label={label}
      style={
        {
          "--count": options.length,
          "--selected": activeOffset,
        } as CSSProperties
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <span className={styles.segmentThumb} aria-hidden="true" />
      {options.map((option, index) => (
        <label
          key={option.value}
          data-active={highlightedIndex === index || undefined}
          data-icon={option.icon || undefined}
        >
          <input
            type="radio"
            name={uid}
            value={option.value}
            aria-label={option.label}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.icon ? (
            <>
              <Icon name={option.icon} />
              <Tooltip label={option.label} />
            </>
          ) : option.label}
        </label>
      ))}
    </div>
  );
}
