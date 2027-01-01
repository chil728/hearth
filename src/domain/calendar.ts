import { parseDate } from "@internationalized/date";

export type CalendarRepeat = "none" | "daily" | "weekly" | "monthly" | "custom";

export type CalendarCustomRepeat =
  | { kind: "interval"; interval: number }
  | { kind: "weekdays"; weekdays: readonly number[] }
  | { kind: "monthday"; days: readonly number[] };

export type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay?: boolean;
  repeat?: CalendarRepeat;
  customRepeat?: CalendarCustomRepeat;
  categoryId: string;
  place?: string;
  notes?: string;
  participantIds: readonly string[];
  reminder?: boolean;
  /** Desktop default surface: "quick" opens anchored Popover; "detail" opens sibling docked drawer */
  focusLevel?: "quick" | "detail";
};

// Compare calendar dates, independent of the device's local timezone and DST.
export function occursOn(event: CalendarEvent, date: string) {
  if (date === event.date) return true;
  if (date < event.date || !event.repeat || event.repeat === "none") return false;
  if (event.repeat === "daily") return true;
  if (event.repeat === "monthly") return date.slice(8) === event.date.slice(8);
  const elapsed = (Date.parse(date) - Date.parse(event.date)) / 86400000;
  if (event.repeat === "weekly") return elapsed % 7 === 0;
  const rule = event.customRepeat;
  if (rule?.kind === "interval") return elapsed % rule.interval === 0;
  if (rule?.kind === "weekdays") return rule.weekdays.includes(new Date(date).getUTCDay());
  return rule?.kind === "monthday" && rule.days.includes(Number(date.slice(8)));
}

// Show the next occurrence per series, including appointments in progress.
export function nextOccurrence(event: CalendarEvent, today: string, time: string): CalendarEvent[] {
  if (event.date > today) return [event];
  if ((event.allDay || event.endTime > time) && occursOn(event, today))
    return [{ ...event, date: today }];
  if (!event.repeat || event.repeat === "none") return [];
  const start = parseDate(today);
  const interval = event.repeat === "weekly" ? 7
    : event.repeat === "daily" ? 1
    : event.repeat === "custom" && event.customRepeat?.kind === "interval"
      ? event.customRepeat.interval
      : undefined;
  if (interval) {
    const days = interval - (start.compare(parseDate(event.date)) % interval);
    return [{ ...event, date: start.add({ days }).toString() }];
  }
  // A monthly rule on the 31st may skip an entire month.
  for (let days = 1; days <= 62; days++) {
    const date = start.add({ days }).toString();
    if (occursOn(event, date)) return [{ ...event, date }];
  }
  return [];
}
