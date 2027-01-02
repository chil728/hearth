"use client";

import { parseDate, parseTime } from "@internationalized/date";
import { useCallback, useState, useSyncExternalStore } from "react";
import {
  Button as Trigger,
  Calendar as AriaCalendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker as AriaDatePicker,
  DateRangePicker as AriaDateRangePicker,
  DateSegment,
  Dialog,
  DialogTrigger,
  FieldError,
  Group,
  Heading,
  I18nProvider,
  Label,
  ListBox,
  ListBoxItem,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  RangeCalendar as AriaRangeCalendar,
  Select as AriaSelect,
  SelectValue,
  Text,
  TimeField,
} from "react-aria-components";
import { Button, Icon, type IconName, type Size } from "../../primitives/base";
import { AriaIconButton } from "../../primitives/aria-button";
import { scrollFadeRef } from "../../foundations/scroll-fade";
import styles from "./pickers.module.css";

const subscribe = () => () => {};
function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

type Option = { value: string; label: string; disabled?: boolean; color?: string };

function OptionLabel({ item }: { item: Option }) {
  return (
    <span className={styles.optionLabel}>
      {item.color && <span className={styles.swatch} aria-hidden="true" style={{backgroundColor: item.color}} />}
      {item.label}
    </span>
  );
}
type PickerProps = {
  label: string;
  name?: string;
  size?: Size;
  layout?: "stack" | "inline";
  value?: string | null;
  defaultValue?: string;
  onChange?: (value: string | null) => void;
  disabled?: boolean;
  required?: boolean;
  error?: string;
};

function fieldProps({
  size = "md",
  layout = "stack",
  name,
  disabled,
  required,
  error,
}: PickerProps) {
  return {
    className: styles.picker,
    "data-size": size,
    "data-layout": layout === "inline" ? "inline" : undefined,
    name,
    isDisabled: disabled,
    isRequired: required,
    isInvalid: !!error,
    validationBehavior: "aria" as const,
  };
}

export function Select({
  options,
  hideLabel,
  description,
  placeholder = "請選擇",
  ...props
}: PickerProps & {
  options: readonly Option[];
  placeholder?: string;
  hideLabel?: boolean;
  description?: string;
}) {
  return (
    <I18nProvider locale="zh-TW">
      <AriaSelect
        {...fieldProps(props)}
        aria-label={hideLabel ? props.label : undefined}
        placeholder={placeholder}
        value={props.value}
        defaultValue={props.defaultValue}
        onChange={(key) => props.onChange?.(key === null ? null : String(key))}
      >
        {!hideLabel && <Label>{props.label}</Label>}
        <Trigger className={styles.input}>
          <SelectValue<Option>>
            {({ selectedItem, selectedText, isPlaceholder }) =>
              isPlaceholder ? placeholder : selectedItem ? <OptionLabel item={selectedItem} /> : selectedText}
          </SelectValue>
          <Icon name="expand-more" />
        </Trigger>
        {description && <Text slot="description" className={styles.description}>{description}</Text>}
        {props.error && <FieldError>{props.error}</FieldError>}
        <Popover
          className={styles.popup}
          offset={6}
          placement="bottom start"
          data-size={props.size ?? "md"}
        >
          <ListBox ref={scrollFadeRef} className={styles.list}>
            {options.map((item) => (
              <ListBoxItem
                className={styles.option}
                textValue={item.label}
                value={item}
                key={item.value}
                id={item.value}
                isDisabled={item.disabled}
              >
                {({ isSelected }) => (
                  <>
                    <OptionLabel item={item} />
                    {isSelected && <Icon name="check" />}
                  </>
                )}
              </ListBoxItem>
            ))}
          </ListBox>
        </Popover>
      </AriaSelect>
    </I18nProvider>
  );
}

export function DropdownMenu({
  label,
  ariaLabel,
  items,
  onAction,
  size = "md",
}: {
  label: string;
  ariaLabel?: string;
  items: readonly (Option & { icon?: IconName; tone?: "danger" })[];
  onAction: (value: string) => void;
  size?: Size;
}) {
  return (
    <MenuTrigger>
      <Trigger
        className={styles.input}
        data-menu=""
        aria-label={ariaLabel ? `${ariaLabel}，${label}` : undefined}
        data-size={size}
      >
        {label}
        <Icon name="expand-more" />
      </Trigger>
      <Popover className={styles.popup} placement="bottom start" offset={6} data-size={size}>
        <Menu
          ref={scrollFadeRef}
          aria-label={label}
          className={styles.list}
          onAction={(key) => onAction(String(key))}
        >
          {items.map((item) => (
            <MenuItem
              id={item.value}
              key={item.value}
              data-tone={item.tone}
              textValue={item.label}
              className={styles.option}
              isDisabled={item.disabled}
            >
              {item.icon && <Icon name={item.icon} />}
              {item.label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

function Parts({ slot }: { slot?: "start" | "end" }) {
  return (
    <DateInput className={styles.parts} slot={slot}>
      {(segment) => <DateSegment segment={segment} className={styles.part} />}
    </DateInput>
  );
}

export function DatePicker({ min, max, ...props }: PickerProps & { min?: string; max?: string }) {
  return (
    <I18nProvider locale="zh-TW">
      <AriaDatePicker
        {...fieldProps(props)}
        value={props.value ? parseDate(props.value) : props.value === null ? null : undefined}
        defaultValue={props.defaultValue ? parseDate(props.defaultValue) : undefined}
        minValue={min ? parseDate(min) : undefined}
        maxValue={max ? parseDate(max) : undefined}
        onChange={(date) => props.onChange?.(date?.toString() ?? null)}
      >
        <Label>{props.label}</Label>
        <Group className={styles.input}>
          <Parts />
          <AriaIconButton icon="calendar-month-outline" label="開啟日曆" />
        </Group>
        {props.error && <FieldError>{props.error}</FieldError>}
        <CalendarPopup />
      </AriaDatePicker>
    </I18nProvider>
  );
}

type DateMarkers = {
  marked?: readonly string[];
  isMarked?: (date: string) => boolean;
};

function Month({ marked = [], isMarked }: DateMarkers) {
  return (
    <>
      <header>
        <AriaIconButton slot="previous" icon="chevron-left" label="上個月" />
        <Heading />
        <AriaIconButton slot="next" icon="chevron-right" label="下個月" />
      </header>
      <CalendarGrid weekdayStyle="narrow">
        {(date) => (
          <CalendarCell
            className={styles.day}
            date={date}
            data-marked={(isMarked?.(date.toString()) ?? marked.includes(date.toString())) || undefined}
          >
            {({ formattedDate }) => <span className={styles.dayLabel}>{formattedDate}</span>}
          </CalendarCell>
        )}
      </CalendarGrid>
    </>
  );
}

type CalendarProps<T> = {
  label: string;
  value?: T;
  defaultValue?: T;
  onChange?: (date: T) => void;
  min?: string;
  max?: string;
};

export function Calendar({
  label,
  value,
  defaultValue,
  onChange,
  min,
  max,
  marked,
  isMarked,
  weekStart,
  locale="zh-TW",
  fullWidth,
}: CalendarProps<string> & DateMarkers & { weekStart?:"sun"|"mon";locale?:string;fullWidth?:boolean }) {
  const mounted = useMounted();
  if (!mounted) {
    return <div className={styles.calendarSkeleton} aria-hidden="true" />;
  }
  return (
    <I18nProvider locale={locale}>
      <AriaCalendar
        firstDayOfWeek={weekStart}
        data-full={fullWidth||undefined}
        aria-label={label}
        className={styles.calendar}
        value={value ? parseDate(value) : undefined}
        defaultValue={defaultValue ? parseDate(defaultValue) : undefined}
        minValue={min ? parseDate(min) : undefined}
        maxValue={max ? parseDate(max) : undefined}
        onChange={(date) => onChange?.(date.toString())}
      >
        <Month marked={marked} isMarked={isMarked} />
      </AriaCalendar>
    </I18nProvider>
  );
}

export function RangeCalendar({
  label,
  value,
  defaultValue,
  onChange,
  min,
  max,
}: CalendarProps<DateRange>) {
  const mounted = useMounted();
  if (!mounted) {
    return <div className={styles.calendarSkeleton} aria-hidden="true" />;
  }
  return (
    <I18nProvider locale="zh-TW">
      <AriaRangeCalendar
        aria-label={label}
        className={styles.calendar}
        data-range=""
        value={value ? parseRange(value) : undefined}
        defaultValue={defaultValue ? parseRange(defaultValue) : undefined}
        minValue={min ? parseDate(min) : undefined}
        maxValue={max ? parseDate(max) : undefined}
        onChange={(range) =>
          onChange?.({ start: range.start.toString(), end: range.end.toString() })
        }
      >
        <Month />
      </AriaRangeCalendar>
    </I18nProvider>
  );
}

function CalendarPopup({ range = false }: { range?: boolean }) {
  return (
    <Popover className={styles.popup} placement="bottom start" offset={6}>
      <Dialog
        ref={scrollFadeRef}
        className={styles.panel}
        aria-label={range ? "選擇日期範圍" : "選擇日期"}
      >
        {range ? (
          <AriaRangeCalendar className={styles.calendar} data-range="">
            <Month />
          </AriaRangeCalendar>
        ) : (
          <AriaCalendar className={styles.calendar}>
            <Month />
          </AriaCalendar>
        )}
      </Dialog>
    </Popover>
  );
}

export type DateRange = { start: string; end: string };
type RangeProps = Omit<PickerProps, "value" | "defaultValue" | "onChange"> & {
  value?: DateRange | null;
  defaultValue?: DateRange;
  onChange?: (range: DateRange | null) => void;
  min?: string;
  max?: string;
};

function parseRange(range: DateRange) {
  return { start: parseDate(range.start), end: parseDate(range.end) };
}

export function DateRangePicker({
  value,
  defaultValue,
  min,
  max,
  onChange,
  ...props
}: RangeProps) {
  return (
    <I18nProvider locale="zh-TW">
      <AriaDateRangePicker
        {...fieldProps(props)}
        value={value ? parseRange(value) : value}
        defaultValue={defaultValue ? parseRange(defaultValue) : undefined}
        minValue={min ? parseDate(min) : undefined}
        maxValue={max ? parseDate(max) : undefined}
        onChange={(range) =>
          onChange?.(range ? { start: range.start.toString(), end: range.end.toString() } : null)
        }
      >
        <Label>{props.label}</Label>
        <Group className={styles.input}>
          <div className={styles.range}>
            <Parts slot="start" />
            <span aria-hidden="true">至</span>
            <Parts slot="end" />
          </div>
          <AriaIconButton icon="calendar-month-outline" label="開啟日期範圍" />
        </Group>
        {props.error && <FieldError>{props.error}</FieldError>}
        <CalendarPopup range />
      </AriaDateRangePicker>
    </I18nProvider>
  );
}

function TimeColumn({
  label,
  count,
  value,
  onChange,
}: {
  label: string;
  count: number;
  value: number;
  onChange: (number: number) => void;
}) {
  const scrollToSelected = useCallback((list: HTMLDivElement | null, smooth: boolean) => {
    if (!list) return;
    const selected = list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!selected) return;
    const top = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
    list.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const centerSelection = useCallback(
    (list: HTMLDivElement | null) => {
      if (!list) return;
      const frame = requestAnimationFrame(() => scrollToSelected(list, false));
      return () => cancelAnimationFrame(frame);
    },
    [scrollToSelected],
  );

  return (
    <div>
      <span>{label}</span>
      <ListBox
        ref={centerSelection}
        aria-label={label}
        className={styles.column}
        selectionMode="single"
        disallowEmptySelection
        selectionBehavior="replace"
        selectedKeys={[value]}
        onSelectionChange={(keys) => {
          if (keys !== "all" && keys.size) {
            onChange(Number([...keys][0]));
          }
        }}
      >
        {Array.from({ length: count }, (_, number) => number).map((i) => (
          <ListBoxItem key={i} id={i} className={styles.option}>
            {String(i).padStart(2, "0")}
          </ListBoxItem>
        ))}
      </ListBox>
    </div>
  );
}

export function TimePicker(props: PickerProps) {
  const [local, setLocal] = useState(props.defaultValue ?? null);
  const value = props.value === undefined ? local : props.value;
  const [draft, setDraft] = useState(parseTime("00:00"));
  function commit(next: string | null) {
    setLocal(next);
    props.onChange?.(next);
  }
  return (
    <I18nProvider locale="zh-TW">
      <TimeField
        {...fieldProps(props)}
        hourCycle={24}
        granularity="minute"
        value={value ? parseTime(value) : null}
        onChange={(time) => commit(time?.toString().slice(0, 5) ?? null)}
      >
        <Label>{props.label}</Label>
        <Group className={styles.input}>
          <Parts />
          <DialogTrigger
            onOpenChange={(open) => {
              if (open) setDraft(parseTime(value ?? "00:00"));
            }}
          >
            <AriaIconButton isDisabled={props.disabled} icon="schedule" label="開啟時間選擇器" />
            <Popover className={styles.popup} placement="bottom end" offset={6}>
              <Dialog ref={scrollFadeRef} className={styles.panel} aria-label="選擇時間">
                {({ close }) => (
                  <>
                    <div className={styles.clock}>
                      <TimeColumn
                        label="時"
                        count={24}
                        value={draft.hour}
                        onChange={(hour) => setDraft(draft.set({ hour }))}
                      />
                      <TimeColumn
                        label="分"
                        count={60}
                        value={draft.minute}
                        onChange={(minute) => setDraft(draft.set({ minute }))}
                      />
                    </div>
                    <div className={styles.footer}>
                      <Button variant="ghost" size="sm" onClick={close}>
                        取消
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          commit(draft.toString().slice(0, 5));
                          close();
                        }}
                      >
                        套用
                      </Button>
                    </div>
                  </>
                )}
              </Dialog>
            </Popover>
          </DialogTrigger>
        </Group>
        {props.error && <FieldError>{props.error}</FieldError>}
      </TimeField>
    </I18nProvider>
  );
}
