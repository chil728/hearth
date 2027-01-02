"use client";

import { type CSSProperties, type PointerEvent, useId, useRef, useState } from "react";
import {
  Button as Trigger,
  ColorArea,
  ColorField,
  ColorPicker as AriaColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorThumb,
  ComboBox as AriaComboBox,
  Dialog,
  DialogTrigger,
  Group,
  I18nProvider,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField as AriaNumberField,
  Popover,
  Slider as AriaSlider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  Text,
} from "react-aria-components";
import { Icon, type Size } from "../../primitives/base";
import { AriaIconButton } from "../../primitives/aria-button";
import fields from "./pickers.module.css";
import { scrollFadeRef } from "../../foundations/scroll-fade";
import { Tooltip } from "../../primitives/tooltip";
import styles from "./inputs.module.css";

type InputProps<T> = {
  label: string;
  name?: string;
  size?: Size;
  disabled?: boolean;
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
};

/**
 * Distinguishes a click-to-jump (smoothly eased glide) from an active pointer drag
 * (instantaneous 1:1 pointer tracking with zero latency).
 */
function useLiveDrag() {
  const [liveDrag, setLiveDrag] = useState(false);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);

  const handlers = {
    onPointerDownCapture(event: PointerEvent<HTMLElement>) {
      start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      setLiveDrag(false);
    },
    onPointerMoveCapture(event: PointerEvent<HTMLElement>) {
      const origin = start.current;
      if (!origin || origin.id !== event.pointerId) return;
      const dist = Math.hypot(event.clientX - origin.x, event.clientY - origin.y);
      if (dist > 3) setLiveDrag(true);
    },
    onPointerUpCapture(event: PointerEvent<HTMLElement>) {
      if (start.current?.id === event.pointerId) {
        start.current = null;
        setLiveDrag(false);
      }
    },
    onPointerCancelCapture(event: PointerEvent<HTMLElement>) {
      if (start.current?.id === event.pointerId) {
        start.current = null;
        setLiveDrag(false);
      }
    },
  };

  return { liveDrag, handlers };
}

export function ColorPicker({
  label,
  name,
  size = "md",
  disabled,
  value,
  defaultValue = "#0EA5E9",
  onChange,
  trigger = "field",
  presets,
}: InputProps<string> & {
  trigger?: "field" | "swatch";
  presets?: readonly string[];
}) {
  const id = useId();
  const areaDrag = useLiveDrag();
  const hueDrag = useLiveDrag();

  return (
    <I18nProvider locale="zh-TW">
      <AriaColorPicker
        value={value}
        defaultValue={defaultValue}
        onChange={(color) => onChange?.(color.toString("hex"))}
      >
        {({ color }) => {
          const currentHex = color.toString("hex").toUpperCase();
          const popup = (
            <Popover
              className={fields.popup}
              placement={trigger === "swatch" ? "bottom end" : "bottom start"}
              offset={6}
              data-size={size}
            >
              <Dialog ref={scrollFadeRef} className={styles.colors} aria-label={label}>
                {presets && presets.length > 0 && (
                  <div className={styles.presets}>
                    {presets.map((hex) => {
                      const active = hex.toUpperCase() === currentHex;
                      return (
                        <button
                          key={hex}
                          type="button"
                          aria-pressed={active}
                          aria-label={`選擇色彩 ${hex}`}
                          className={styles.presetBtn}
                          data-active={active || undefined}
                          onClick={() => onChange?.(hex)}
                        >
                          <span
                            className={styles.presetDot}
                            style={{ background: hex }}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
                <div
                  className={styles.colorSurface}
                  data-live-drag={areaDrag.liveDrag || undefined}
                  {...areaDrag.handlers}
                >
                  <ColorArea
                    colorSpace="hsb"
                    xChannel="saturation"
                    yChannel="brightness"
                    className={styles.area}
                  >
                    <ColorThumb className={styles.thumb} />
                  </ColorArea>
                </div>
                <div
                  className={styles.colorSurface}
                  data-live-drag={hueDrag.liveDrag || undefined}
                  {...hueDrag.handlers}
                >
                  <ColorSlider colorSpace="hsb" channel="hue">
                    <SliderTrack className={styles.hue}>
                      <ColorThumb className={styles.thumb} />
                    </SliderTrack>
                  </ColorSlider>
                </div>
                <ColorField className={styles.hexInput} validationBehavior="aria">
                  <Label>HEX</Label>
                  <Input className={styles.hexValue} autoComplete="off" />
                </ColorField>
              </Dialog>
            </Popover>
          );

          if (trigger === "swatch") {
            return (
              <DialogTrigger>
                <Trigger
                  className={styles.swatchTrigger}
                  isDisabled={disabled}
                  aria-label={label}
                  aria-haspopup="dialog"
                >
                  <ColorSwatch className={styles.swatchDot} />
                  <Tooltip label={label} />
                </Trigger>
                {popup}
              </DialogTrigger>
            );
          }

          return (
            <div className={fields.picker} data-size={size}>
              <label htmlFor={id}>{label}</label>
              <DialogTrigger>
                <Trigger id={id} className={fields.input} isDisabled={disabled} aria-label={label}>
                  <span className={styles.hex}>
                    <ColorSwatch className={styles.swatch} />
                    {currentHex}
                  </span>
                  <Icon name="expand-more" />
                </Trigger>
                {popup}
              </DialogTrigger>
              {name && (
                <input type="hidden" name={name} value={color.toString("hex")} disabled={disabled} />
              )}
            </div>
          );
        }}
      </AriaColorPicker>
    </I18nProvider>
  );
}

type NumericProps = InputProps<number> & {
  min?: number;
  max?: number;
  step?: number;
  hideLabel?: boolean;
};

export function NumberField({
  label,
  value,
  defaultValue,
  onChange,
  name,
  size = "md",
  disabled,
  min,
  max,
  step,
  hideLabel = false,
  fullWidth = false,
  description,
}: NumericProps & { fullWidth?: boolean; description?: string }) {
  const prevRef = useRef<number | undefined>(value ?? defaultValue);
  const [nudge, setNudge] = useState<{ dir: "up" | "down"; seq: number } | null>(null);

  return (
    <I18nProvider locale="zh-TW">
      <AriaNumberField
        name={name}
        aria-label={hideLabel ? label : undefined}
        minValue={min}
        maxValue={max}
        step={step}
        value={value}
        defaultValue={defaultValue}
        validationBehavior="aria"
        isDisabled={disabled}
        onChange={(next) => {
          const prev = prevRef.current;
          if (typeof prev === "number" && Number.isFinite(next) && next !== prev) {
            setNudge((curr) => ({
              dir: next > prev ? "up" : "down",
              seq: (curr?.seq ?? 0) + 1,
            }));
          }
          prevRef.current = next;
          onChange?.(next);
        }}
        className={fields.picker}
        data-size={size}
        data-full={fullWidth || undefined}
      >
        {!hideLabel && <Label>{label}</Label>}
        <Group className={fields.input} data-stepper="">
          <AriaIconButton slot="decrement" icon="remove" label="減少" />
          <span
            key={nudge?.seq ?? 0}
            className={styles.numberWrap}
            data-nudge={nudge?.dir}
          >
            <Input className={styles.number} autoComplete="off" />
          </span>
          <AriaIconButton slot="increment" icon="add" label="增加" />
        </Group>
        {description && <Text slot="description" className={fields.description}>{description}</Text>}
      </AriaNumberField>
    </I18nProvider>
  );
}

export function Slider({
  label,
  name,
  size = "md",
  min = 0,
  max = 100,
  step = 1,
  disabled,
  value,
  defaultValue,
  onChange,
}: NumericProps) {
  const { liveDrag, handlers } = useLiveDrag();

  return (
    <I18nProvider locale="zh-TW">
      <AriaSlider
        minValue={min}
        maxValue={max}
        step={step}
        value={value}
        defaultValue={defaultValue}
        isDisabled={disabled}
        onChange={onChange}
        className={styles.slider}
        data-size={size}
      >
        <Label>{label}</Label>
        <SliderOutput />
        <div
          className={styles.trackHost}
          data-live-drag={liveDrag || undefined}
          {...handlers}
        >
          <SliderTrack
            className={styles.track}
            style={({ state }) => ({ "--progress": state.getThumbPercent(0) }) as CSSProperties}
          >
            <div className={styles.rail} />
            <SliderThumb name={name} className={styles.knob} />
          </SliderTrack>
        </div>
      </AriaSlider>
    </I18nProvider>
  );
}

export function ComboBox({
  label,
  name,
  value,
  defaultValue,
  onChange,
  disabled,
  size = "md",
  options,
}: InputProps<string | null> & {
  options: readonly { value: string; label: string }[];
}) {
  return (
    <I18nProvider locale="zh-TW">
      <AriaComboBox
        className={fields.picker}
        data-size={size}
        menuTrigger="focus"
        name={name}
        validationBehavior="aria"
        value={value}
        defaultValue={defaultValue}
        isDisabled={disabled}
        onChange={(key) => onChange?.(key === null ? null : String(key))}
        allowsEmptyCollection
      >
        <Label>{label}</Label>
        <Group className={fields.input}>
          <Input className={styles.combo} placeholder="輸入關鍵字" autoComplete="off" />
          <AriaIconButton icon="expand-more" label="展開選項" />
        </Group>
        <Popover className={fields.popup} placement="bottom start" offset={6} data-size={size}>
          <ListBox
            ref={scrollFadeRef}
            className={fields.list}
            renderEmptyState={() => <span className={styles.empty}>找不到相符項目。</span>}
          >
            {options.map((item) => (
              <ListBoxItem id={item.value} key={item.value} className={fields.option}>
                {item.label}
              </ListBoxItem>
            ))}
          </ListBox>
        </Popover>
      </AriaComboBox>
    </I18nProvider>
  );
}
