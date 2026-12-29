"use client";

import { occursOn } from "./recurrence";
import { ConfirmDialog, FormActions } from "../patterns/actions";

import { usePanelWidth } from "../components/resize";

import {
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Dialog as AriaDialog, Popover as AriaPopover } from "react-aria-components";
import { Avatar, Badge, Button, Icon, IconButton, Text } from "../primitives/base";
import { AvatarGroup } from "../components/avatar-group";
import { Alert, Drawer, EmptyState, type Notify, useToast } from "../components/feedback";
import { Checkbox, Form, SegmentedControl, Switch, TextArea, TextField } from "../primitives/fields";
import { ColorPicker, NumberField } from "../components/inputs";
import { InsetSidebarTrigger, useInsetSidebar } from "../patterns/inset-shell";
import { Stack } from "../components/layout";
import { Tabs } from "../components/navigation";
import { timeLabel } from "../foundations/time";
import { Calendar, DatePicker, Select, TimePicker } from "../components/pickers";
import pickers from "../components/pickers.module.css";
import { scrollFadeRef } from "../foundations/scroll-fade";
import styles from "./calendar-workspace.module.css";

export type CalendarCategory = {
  id: string;
  label: string;
  color: string;
};

export type CalendarParticipant = {
  id: string;
  name: string;
  role: string;
  src?: string;
  phone?: string;
  note?: string;
};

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

export type CalendarPreferences = {
  startHour: number;
  endHour: number;
  weekStart: "sun" | "mon";
  showWeekends: boolean;
  density: "compact" | "comfortable";
};

type EventUpdate = (events: CalendarEvent[]) => CalendarEvent[];

type CalendarDisplay = {
  view: ViewMode;
  calendarPanel: boolean;
  calendarWidth?: number;
  inspectorWidth?: number;
  hiddenCategories: string[];
  colors: Record<string, string>;
};
export type CalendarWorkspaceProps = {
  defaultDate: string;
  initialDate?: string;
  initialCreate?: boolean;
  timeZone?: string;
  timeFormat?: "12h" | "24h";
  locale?: string;
  display?: CalendarDisplay;
  onDisplayChange?: (changes: Partial<CalendarDisplay>) => void;
  /** Return false to keep the editor open when persistence fails. */
  onEventsChange?: (update: EventUpdate) => boolean | Promise<boolean>;
  currentTime?: string;
  categories: readonly CalendarCategory[];
  participants: readonly CalendarParticipant[];
  currentParticipantId?: string;
  events: readonly CalendarEvent[];
  preferences?: Partial<CalendarPreferences>;
  onNotify?: Notify;
  embedded?: boolean;
};

type LayoutTier = "mobile" | "compact" | "desktop";

type ViewMode = "day" | "week" | "month";

type DraftEvent = {
  id?: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  repeat: CalendarRepeat;
  customRepeat?: CalendarCustomRepeat;
  categoryId: string;
  place: string;
  notes: string;
  participantIds: string[];
  reminder: boolean;
};

type PopoverState =
  | { kind: "event"; eventId: string; x: number; y: number }
  | {
      kind: "quick-create";
      date: string;
      startTime: string;
      endTime: string;
      x: number;
      y: number;
    };

type InspectorState = { kind: "edit"; draft: DraftEvent } | { kind: "create"; draft: DraftEvent };

type MobileSheetTop =
  { kind: "participant"; participantId: string } | { kind: "edit"; draft: DraftEvent };

const CATEGORY_PRESETS = [
  "#0EA5E9",
  "#F97316",
  "#14B8A6",
  "#6366F1",
  "#EAB308",
  "#F43F5E",
  "#10B981",
  "#64748B",
] as const;

const DEFAULT_START_HOUR = 7;
const DEFAULT_END_HOUR = 21;
const DEFAULT_HOUR_HEIGHT = 64;
const COMPACT_HOUR_HEIGHT = 48;
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"] as const;
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const repeatSegmentOptions = [
  { value: "none", label: "無" },
  { value: "daily", label: "每天" },
  { value: "weekly", label: "每週" },
  { value: "monthly", label: "每月" },
  { value: "custom", label: "自訂" },
] as const satisfies readonly { value: CalendarRepeat; label: string }[];

const customRepeatModeOptions = [
  { value: "interval", label: "每隔" },
  { value: "weekdays", label: "每逢" },
  { value: "monthday", label: "每月" },
] as const satisfies readonly { value: CalendarCustomRepeat["kind"]; label: string }[];

const INTERVAL_PRESETS = [2, 3, 7, 14] as const;

function createCustomRepeatForKind(
  kind: CalendarCustomRepeat["kind"],
  dateIso: string,
): CalendarCustomRepeat {
  if (kind === "interval") return { kind: "interval", interval: 2 };
  if (kind === "weekdays") return { kind: "weekdays", weekdays: [weekdayOf(dateIso)] };
  return { kind: "monthday", days: [parseIso(dateIso).day] };
}

function formatRepeatSummary(
  repeat: CalendarRepeat | undefined,
  custom?: CalendarCustomRepeat,
): string {
  if (!repeat || repeat === "none") return "不重複";
  if (repeat === "daily") return "每天";
  if (repeat === "weekly") return "每週";
  if (repeat === "monthly") return "每月";
  if (!custom) return "自訂重複";
  if (custom.kind === "interval") {
    return custom.interval <= 1 ? "每天" : `每隔 ${custom.interval} 天`;
  }
  if (custom.kind === "weekdays") {
    const sorted = [...new Set(custom.weekdays)].sort((a, b) => a - b);
    if (sorted.length === 0) return "自訂重複";
    if (sorted.length === 7) return "每天";
    if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) {
      return "逢週一至週五";
    }
    if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) {
      return "逢週末";
    }
    const ordered = [...sorted.filter((d) => d !== 0), ...sorted.filter((d) => d === 0)];
    return `逢週${ordered.map((d) => WEEKDAYS[d]).join("、")}`;
  }
  const days = [...new Set(custom.days)].sort((a, b) => a - b);
  if (days.length === 0) return "每月重複";
  return `每月 ${days.join("、")} 號`;
}

function parseIso(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y || 2026, month: m || 1, day: d || 1 };
}

function toIso(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(iso: string, offset: number) {
  const { year, month, day } = parseIso(iso);
  return toIso(new Date(Date.UTC(year, month - 1, day + offset)));
}

function addMonths(iso: string, offset: number) {
  const { year, month, day } = parseIso(iso);
  const last = new Date(Date.UTC(year, month - 1 + offset + 1, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(year, month - 1 + offset, Math.min(day, last))));
}

function weekdayOf(iso: string) {
  const { year, month, day } = parseIso(iso);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function weekDates(anchorIso: string, weekStart: "sun" | "mon" = "sun") {
  const day = weekdayOf(anchorIso);
  const offset = weekStart === "mon" ? (day + 6) % 7 : day;
  const start = addDays(anchorIso, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function monthGridDates(anchorIso: string, weekStart: "sun" | "mon" = "sun") {
  const { year, month } = parseIso(anchorIso);
  const firstIso = toIso(new Date(Date.UTC(year, month - 1, 1)));
  const firstDay = weekdayOf(firstIso);
  const offset = weekStart === "mon" ? (firstDay + 6) % 7 : firstDay;
  const start = addDays(firstIso, -offset);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

function timeToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(total: number) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function dateHeading(iso: string, english: boolean) {
  if (english)
    return new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(
      new Date(iso),
    );
  const { year, month, day } = parseIso(iso);
  return `${year} 年 ${month} 月 ${day} 日（週${WEEKDAYS[weekdayOf(iso)]}）`;
}

/** Partition overlapping timed events on the same day into side-by-side columns so blocks never collide */
function layoutDayEvents(
  items: readonly CalendarEvent[],
  startHour: number,
  endHour: number,
  hourHeight: number,
) {
  const rangeStart = startHour * 60;
  const rangeEnd = (endHour + 1) * 60;
  const inRange = items.filter((ev) => {
    const start = timeToMinutes(ev.startTime);
    const end = Math.max(start + 30, timeToMinutes(ev.endTime));
    return end > rangeStart && start < rangeEnd;
  });
  const sorted = [...inRange].sort(
    (a, b) =>
      timeToMinutes(a.startTime) - timeToMinutes(b.startTime) ||
      timeToMinutes(b.endTime) - timeToMinutes(a.endTime),
  );
  const clusters: CalendarEvent[][] = [];
  for (const ev of sorted) {
    const start = timeToMinutes(ev.startTime);
    const last = clusters[clusters.length - 1];
    if (!last) {
      clusters.push([ev]);
      continue;
    }
    const maxEnd = Math.max(...last.map((item) => timeToMinutes(item.endTime)));
    if (start < maxEnd) {
      last.push(ev);
    } else {
      clusters.push([ev]);
    }
  }

  const placed: {
    event: CalendarEvent;
    col: number;
    cols: number;
    top: number;
    height: number;
  }[] = [];

  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: { event: CalendarEvent; col: number }[] = [];
    for (const ev of cluster) {
      const start = timeToMinutes(ev.startTime);
      const end = Math.max(start + 30, timeToMinutes(ev.endTime));
      let col = colEnds.findIndex((colEnd) => colEnd <= start);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(end);
      } else {
        colEnds[col] = end;
      }
      assigned.push({ event: ev, col });
    }
    const totalCols = colEnds.length;
    for (const { event, col } of assigned) {
      const startMin = Math.max(rangeStart, timeToMinutes(event.startTime));
      const endMin = Math.min(rangeEnd, Math.max(startMin + 30, timeToMinutes(event.endTime)));
      const top = ((startMin - rangeStart) / 60) * hourHeight;
      const height = Math.max(28, ((endMin - startMin) / 60) * hourHeight - 3);
      placed.push({ event, col, cols: totalCols, top, height });
    }
  }
  return placed;
}

function clampPopoverPosition(anchorX: number, anchorY: number, width = 312, height = 280) {
  if (typeof window === "undefined") return { left: anchorX, top: anchorY };
  const pad = 16;
  const preferRight = anchorX + 12 + width <= window.innerWidth - pad;
  const left = preferRight ? anchorX + 12 : Math.max(pad, anchorX - width - 12);
  const top = Math.max(pad, Math.min(window.innerHeight - height - pad, anchorY - 24));
  return { left, top };
}

function eventToDraft(ev: CalendarEvent): DraftEvent {
  return {
    id: ev.id,
    title: ev.title,
    date: ev.date,
    startTime: ev.startTime,
    endTime: ev.endTime,
    allDay: Boolean(ev.allDay),
    repeat: ev.repeat ?? "none",
    customRepeat: ev.customRepeat,
    categoryId: ev.categoryId,
    place: ev.place ?? "",
    notes: ev.notes ?? "",
    participantIds: [...ev.participantIds],
    reminder: Boolean(ev.reminder),
  };
}

function emptyDraft(
  date: string,
  categoryId: string,
  startTime = "10:00",
  endTime = "11:00",
  defaultParticipantIds: readonly string[] = [],
): DraftEvent {
  return {
    title: "",
    date,
    startTime,
    endTime,
    allDay: false,
    repeat: "none",
    categoryId,
    place: "",
    notes: "",
    participantIds: [...defaultParticipantIds],
    reminder: false,
  };
}

export function CalendarWorkspace({
  defaultDate,
  initialDate,
  initialCreate,
  timeZone,
  timeFormat = "24h",
  locale,
  display,
  onDisplayChange,
  onEventsChange,
  currentTime = "09:45",
  categories: initialCategories,
  participants,
  currentParticipantId,
  events: initialEvents,
  preferences,
  onNotify,
  embedded = false,
}: CalendarWorkspaceProps) {
  const hourHeight = preferences?.density === "compact" ? COMPACT_HOUR_HEIGHT : DEFAULT_HOUR_HEIGHT;
  const weekStart = preferences?.weekStart ?? "sun";
  const showWeekends = preferences?.showWeekends ?? true;
  const english = locale === "en-US";
  const formatDateHeading = (iso: string) => dateHeading(iso, english);
  const weekdays = english ? WEEKDAYS_EN : WEEKDAYS;
  const weekdayOrder = weekStart === "mon" ? [...weekdays.slice(1), weekdays[0]] : weekdays;
  const insetSidebar = useInsetSidebar();
  const mainId = useId();
  const editorFormId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [layoutTier, setLayoutTier] = useState<LayoutTier>("desktop");
  const [available, setAvailable] = useState(1440);
  const isWideForBoth = available >= 1260;
  const [localPanel, setLocalPanel] = useState(true);
  const utilityPanelOpen = display?.calendarPanel ?? localPanel;
  const [utilityDrawerOpen, setUtilityDrawerOpen] = useState(false);
  const [localView, setLocalView] = useState<ViewMode>("week");
  const view = display?.view ?? localView;
  function setView(next: ViewMode) {
    setLocalView(next);
    onDisplayChange?.({ view: next });
  }
  const [focusedSlot, setFocusedSlot] = useState<{ date: string; hour: number }>();
  const [selectedDate, setSelectedDate] = useState(initialDate ?? defaultDate);
  const [localColors, setLocalColors] = useState<Record<string, string>>({});
  const colors = display?.colors ?? localColors;
  const categories = useMemo(
    () => initialCategories.map((cat) => ({ ...cat, color: colors[cat.id] ?? cat.color })),
    [initialCategories, colors],
  );
  const [localEvents, setLocalEvents] = useState<CalendarEvent[]>(() => [...initialEvents]);
  const events = onEventsChange ? initialEvents : localEvents;
  const setEvents = onEventsChange ?? setLocalEvents;
  const [localHidden, setLocalHidden] = useState<string[]>([]);
  const hidden = display?.hiddenCategories ?? localHidden;
  const enabledCats = useMemo(
    () => categories.filter((cat) => !hidden.includes(cat.id)).map((cat) => cat.id),
    [categories, hidden],
  );
  function hideCategories(next: string[]) {
    setLocalHidden(next);
    onDisplayChange?.({ hiddenCategories: next });
  }
  const offset = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(new Date(`${selectedDate}T12:00Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  const formatTime = (value: string) => timeLabel(value, timeFormat);
  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CalendarEvent | null>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [inspector, setInspector] = useState<InspectorState | null>(null);
  const [draftError, setDraftError] = useState<"title" | "date" | "start" | "end" | "storage">();
  const [customRepeatOpen, setCustomRepeatOpen] = useState(false);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);
  const repeatAnchorRef = useRef<HTMLDivElement>(null);
  const memberTriggerRef = useRef<HTMLButtonElement>(null);

  const selfParticipantId = currentParticipantId ?? participants[0]?.id;
  const orderedParticipants = useMemo(() => {
    if (!selfParticipantId) return [...participants];
    const self = participants.find((p) => p.id === selfParticipantId);
    if (!self) return [...participants];
    return [self, ...participants.filter((p) => p.id !== selfParticipantId)];
  }, [participants, selfParticipantId]);
  const defaultParticipantIds = useMemo(
    () => (selfParticipantId ? [selfParticipantId] : []),
    [selfParticipantId],
  );

  const pendingCreate = useRef(initialCreate);
  const [mobileMonthOpen, setMobileMonthOpen] = useState(false);
  const [mobileEventId, setMobileEventId] = useState<string | null>(null);
  const [mobileTopSheet, setMobileTopSheet] = useState<MobileSheetTop | null>(null);
  const [sheetDragY, setSheetDragY] = useState(0);
  const dragStartRef = useRef<number | null>(null);

  const { notify: localNotify, toast } = useToast();
  const notify = onNotify ?? localNotify;

  const isMobile = layoutTier === "mobile";
  const isDesktop = layoutTier === "desktop";

  // Track container width before paint so mobile mode never flashes multi-day cells
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const nextTier: LayoutTier = width <= 768 ? "mobile" : width <= 1024 ? "compact" : "desktop";
      if (pendingCreate.current) {
        pendingCreate.current = false;
        const draft = emptyDraft(
          initialDate ?? defaultDate,
          initialCategories[0]?.id ?? "general",
          "10:00",
          "11:00",
          defaultParticipantIds,
        );
        if (nextTier === "mobile") setMobileTopSheet({ kind: "edit", draft });
        else setInspector({ kind: "create", draft });
      }
      setLayoutTier(nextTier);
      setAvailable(width);
      if (nextTier === "desktop") {
        setUtilityDrawerOpen(false);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [initialDate, defaultDate, initialCategories, defaultParticipantIds]);

  function toggleUtilityPanel() {
    setPopover(null);
    if (isDesktop) {
      const next = !utilityPanelOpen;
      if (next && !isWideForBoth) setInspector(null);
      setLocalPanel(next);
      onDisplayChange?.({ calendarPanel: next });
    } else {
      setUtilityDrawerOpen((prev) => !prev);
    }
  }

  // Keep the same draft open when rotating a tablet or collapsing the sidebar.
  useLayoutEffect(() => {
    if (isMobile && inspector) {
      setMobileTopSheet({ kind: "edit", draft: inspector.draft });
      setInspector(null);
    } else if (!isMobile && mobileTopSheet?.kind === "edit") {
      setInspector({
        kind: mobileTopSheet.draft.id ? "edit" : "create",
        draft: mobileTopSheet.draft,
      });
      setMobileTopSheet(null);
      setMobileEventId(null);
    }
    if (isMobile && popover) setPopover(null);
  }, [isMobile, inspector, mobileTopSheet, popover]);

  const sheetRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const surface = isMobile
    ? (mobileTopSheet?.kind ?? (mobileEventId ? "detail" : null))
    : (popover?.kind ?? inspector?.kind);
  useLayoutEffect(() => {
    if (!surface) return;
    const panel =
      sheetRef.current ??
      detailRef.current ??
      popoverRef.current ??
      document.getElementById(editorFormId);
    if (!panel) return;
    const previous = document.activeElement;
    const first =
      panel.querySelector<HTMLElement>("input:not([type=hidden])") ??
      panel.querySelector<HTMLElement>("button");
    first?.focus({ preventScroll: true });
    function trap(event: KeyboardEvent) {
      if (event.key !== "Tab" || !panel?.contains(document.activeElement)) return;
      const controls = Array.from(
        panel.querySelectorAll<HTMLElement>('button,input,textarea,a[href],[tabindex="0"]'),
      ).filter(
        (node) => node.tabIndex >= 0 && !node.matches(":disabled") && node.getClientRects().length,
      );
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
      }
    }
    if (isMobile) document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        (panel.contains(document.activeElement) || document.activeElement === document.body)
      ) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [surface, isMobile, editorFormId]);

  // Global Escape handling & outside click for desktop popover
  useEffect(() => {
    if (deleting) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (customRepeatOpen || memberMenuOpen) return;
      if (mobileTopSheet) {
        setMobileTopSheet(null);
      } else if (mobileEventId) {
        setMobileEventId(null);
      } else if (utilityDrawerOpen) {
        setUtilityDrawerOpen(false);
      } else if (popover) {
        setPopover(null);
      } else if (inspector) {
        setInspector(null);
      }
    }
    function onPointerDown(e: globalThis.PointerEvent) {
      if (!popover) return;
      const target = e.target as Node | null;
      if (popoverRef.current && target && !popoverRef.current.contains(target)) {
        setPopover(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [
    deleting,
    customRepeatOpen,
    inspector,
    memberMenuOpen,
    mobileEventId,
    mobileTopSheet,
    popover,
    utilityDrawerOpen,
  ]);

  const catMap = useMemo(() => new Map(categories.map((cat) => [cat.id, cat])), [categories]);
  const participantMap = useMemo(() => new Map(participants.map((p) => [p.id, p])), [participants]);

  const visibleEvents = useMemo(
    () =>
      events.filter(
        (ev) =>
          enabledCats.includes(ev.categoryId) &&
          (!selectedParticipantId || ev.participantIds.includes(selectedParticipantId)),
      ),
    [enabledCats, events, selectedParticipantId],
  );

  const participantEventCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of events) {
      if (!enabledCats.includes(ev.categoryId)) continue;
      for (const pid of ev.participantIds) {
        counts.set(pid, (counts.get(pid) ?? 0) + 1);
      }
    }
    return counts;
  }, [enabledCats, events]);

  const selectedParticipant = selectedParticipantId
    ? (participantMap.get(selectedParticipantId) ?? null)
    : null;

  const isMarked = (date: string) => visibleEvents.some((ev) => occursOn(ev, date));

  const currentWeek = useMemo(() => weekDates(selectedDate, weekStart), [selectedDate, weekStart]);
  const visibleDays = useMemo(() => {
    if (isMobile || view === "day") return [selectedDate];
    if (!showWeekends) {
      return currentWeek.filter((iso) => {
        const w = weekdayOf(iso);
        return w !== 0 && w !== 6;
      });
    }
    return currentWeek;
  }, [currentWeek, isMobile, selectedDate, showWeekends, view]);

  // Expand the current grid only when an appointment falls outside preferred hours.
  let startHour = Math.max(0, Math.min(22, preferences?.startHour ?? DEFAULT_START_HOUR));
  let endHour = Math.max(startHour + 1, Math.min(23, preferences?.endHour ?? DEFAULT_END_HOUR));
  for (const event of visibleEvents) {
    if (event.allDay || !visibleDays.some((day) => occursOn(event, day))) continue;
    startHour = Math.min(startHour, Math.floor(timeToMinutes(event.startTime) / 60));
    endHour = Math.max(endHour, Math.ceil(timeToMinutes(event.endTime) / 60) - 1);
  }
  const hourCount = endHour - startHour + 1;

  // Use one tab stop for the time grid. Arrow keys move within the visible days.
  const slotDay =
    focusedSlot && visibleDays.includes(focusedSlot.date)
      ? focusedSlot.date
      : visibleDays.includes(selectedDate)
        ? selectedDate
        : visibleDays[0];
  const slotHour = Math.min(endHour, Math.max(startHour, focusedSlot?.hour ?? startHour));

  const monthCells = useMemo(
    () => monthGridDates(selectedDate, weekStart),
    [selectedDate, weekStart],
  );
  const selectedParts = useMemo(() => parseIso(selectedDate), [selectedDate]);

  const hasAllDay = useMemo(
    () => visibleDays.some((day) => visibleEvents.some((ev) => ev.allDay && occursOn(ev, day))),
    [visibleDays, visibleEvents],
  );

  const nowTop = useMemo(() => {
    const mins = timeToMinutes(currentTime);
    if (mins < startHour * 60 || mins > (endHour + 1) * 60) return null;
    return ((mins - startHour * 60) / 60) * hourHeight;
  }, [currentTime, endHour, hourHeight, startHour]);

  const popoverEvent =
    popover?.kind === "event" ? (events.find((ev) => ev.id === popover.eventId) ?? null) : null;

  const mobileEvent = mobileEventId ? (events.find((ev) => ev.id === mobileEventId) ?? null) : null;

  const activeParticipant =
    mobileTopSheet?.kind === "participant"
      ? (participantMap.get(mobileTopSheet.participantId) ?? null)
      : null;

  function stepPeriod(dir: -1 | 1) {
    setPopover(null);
    if (isMobile || view === "week") {
      setSelectedDate((prev) => addDays(prev, dir * 7));
    } else if (view === "day") {
      setSelectedDate((prev) => addDays(prev, dir));
    } else {
      setSelectedDate((prev) => addMonths(prev, dir));
    }
  }

  function openInspector(next: InspectorState) {
    setCustomRepeatOpen(false);
    setMemberMenuOpen(false);
    setInspector(next);
  }

  function openCreateDrawer(date = selectedDate, start = "10:00", end = "11:00") {
    const draft = emptyDraft(
      date,
      categories[0]?.id ?? "general",
      start,
      end,
      defaultParticipantIds,
    );
    setPopover(null);
    setDraftError(undefined);
    setCustomRepeatOpen(false);
    setMemberMenuOpen(false);
    if (isMobile) {
      setMobileEventId(null);
      setMobileTopSheet({ kind: "edit", draft });
    } else {
      openInspector({ kind: "create", draft });
    }
  }

  function openEventSurface(ev: CalendarEvent, date: string, e: MouseEvent<HTMLElement>) {
    e.stopPropagation();
    setSelectedDate(date);
    setDraftError(undefined);
    if (isMobile) {
      setMobileTopSheet(null);
      setMobileEventId(ev.id);
      return;
    }
    // If sibling drawer is already open or event requires high focus, open sibling drawer directly
    if (inspector || ev.focusLevel === "detail") {
      setPopover(null);
      openInspector({ kind: "edit", draft: eventToDraft(ev) });
      return;
    }
    // Lightweight focus: open anchored Popover beside clicked block
    const rect = e.currentTarget.getBoundingClientRect();
    setPopover({
      kind: "event",
      eventId: ev.id,
      x: rect.right,
      y: rect.top,
    });
  }

  function openSlotCreate(date: string, hour: number, e: MouseEvent<HTMLButtonElement>) {
    const startTime = minutesToTime(hour * 60);
    const endTime = minutesToTime(Math.min(23 * 60 + 59, (hour + 1) * 60));
    setSelectedDate(date);
    setDraftError(undefined);
    if (isMobile) {
      openCreateDrawer(date, startTime, endTime);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setQuickTitle("");
    setPopover({
      kind: "quick-create",
      date,
      startTime,
      endTime,
      x: rect.right,
      y: rect.top,
    });
  }

  async function commitDraft(draft: DraftEvent) {
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) return setDraftError("title");
    if (!draft.date) return setDraftError("date");
    if (!draft.allDay && !draft.startTime) return setDraftError("start");
    if (!draft.allDay && (!draft.endTime || draft.endTime <= draft.startTime))
      return setDraftError("end");

    const next: CalendarEvent = {
      ...draft,
      id: draft.id || crypto.randomUUID?.() || String(Date.now()),
      title: cleanTitle,
      startTime: draft.startTime || "10:00",
      endTime: draft.endTime || "11:00",
      customRepeat: draft.repeat === "custom" ? draft.customRepeat : undefined,
      place: draft.place.trim() || undefined,
      notes: draft.notes.trim() || undefined,
      focusLevel: events.find((ev) => ev.id === draft.id)?.focusLevel ?? "detail",
    };
    const saved = await setEvents((prev) =>
      draft.id ? prev.map((ev) => (ev.id === draft.id ? next : ev)) : [...prev, next],
    );
    if (saved === false) return setDraftError("storage");
    setDraftError(undefined);
    setPopover(null);
    if (!draft.id || !occursOn(next, selectedDate)) setSelectedDate(next.date);
    if (hidden.includes(next.categoryId)) hideCategories(hidden.filter((id) => id !== next.categoryId));
    if (selectedParticipantId && !next.participantIds.includes(selectedParticipantId))
      setSelectedParticipantId(null);
    if (!isMobile && view === "week" && !showWeekends && [0, 6].includes(weekdayOf(next.date)))
      setView("day");
    notify(`已${draft.id ? "儲存" : "新增"}「${cleanTitle}」`, "success");
    setCustomRepeatOpen(false);
    setMemberMenuOpen(false);
    setInspector(null);
    setMobileTopSheet(null);
  }

  async function deleteEvent(id: string) {
    const index = events.findIndex((ev) => ev.id === id);
    const target = index >= 0 ? events[index] : null;
    if (await setEvents((prev) => prev.filter((ev) => ev.id !== id)) === false) {
      if (inspector || mobileTopSheet) setDraftError("storage");
      else notify("無法刪除行程，請檢查連線並重新整理。", "danger");
      return;
    }
    setPopover(null);
    setInspector(null);
    setMobileTopSheet(null);
    setMobileEventId(null);
    if (target) {
      notify(`已刪除「${target.title}」`, {
        tone: "info",
        duration: 6000,
        action: {
          label: "復原",
          onClick: async () => {
            const restored = await setEvents((prev) => {
              if (prev.some((ev) => ev.id === target.id)) return prev;
              const next = [...prev];
              next.splice(Math.min(index, next.length), 0, target);
              return next;
            });
            if (restored === false) return notify("無法復原行程，請檢查連線並重新整理。", "danger");
            notify(`已復原「${target.title}」`, "success");
          },
        },
      });
    } else {
      notify("已刪除行程", "info");
    }
  }

  async function toggleReminder(id: string) {
    const target = events.find((ev) => ev.id === id);
    const nextReminder = !target?.reminder;
    const saved = await setEvents((prev) =>
      prev.map((ev) => (ev.id === id ? { ...ev, reminder: !ev.reminder } : ev)),
    );
    if (saved === false) return notify("提醒未儲存，請檢查連線並重新整理。", "danger");
    if (target) {
      notify(
        nextReminder ? `已標記「${target.title}」，不會傳送通知。` : `已移除「${target.title}」的提醒標記。`,
        "info",
      );
    }
  }

  function renderEditorForm(
    draft: DraftEvent,
    onChange: (next: DraftEvent) => void,
    formId: string,
  ) {
    return (
      <Form
        id={formId}
        label={draft.id ? "編輯行程" : "新增行程"}
        onSubmit={(e) => {
          e.preventDefault();
          commitDraft(draft);
        }}
      >
        <div className={styles.formSections}>
          {draft.id && events.some((ev) => ev.id === draft.id && ev.repeat && ev.repeat !== "none") && (
            <Text muted small>正在編輯整組重複行程，日期為首次行程的日期。</Text>
          )}
          <div className={styles.formGroup}>
            <TextField
              label="行程名稱"
              value={draft.title}
              required
              placeholder="例如：河濱野餐"
              error={draftError === "title" ? "請輸入行程名稱。" : undefined}
              onChange={(e) => {
                setDraftError(undefined);
                onChange({ ...draft, title: e.target.value });
              }}
            />

            <Select
              label="分類"
              layout="inline"
              size="sm"
              value={draft.categoryId}
              onChange={(val) => val && onChange({ ...draft, categoryId: val })}
              options={categories.map((cat) => ({ value: cat.id, label: cat.label }))}
            />
          </div>

          <div className={styles.formGroup}>
            <div className={styles.toggleRow}>
              <span className={styles.inlineLabel}>全天</span>
              <div className={styles.toggleControl}>
                <Switch
                  size="sm"
                  label="全天行程"
                  hideLabel
                  checked={draft.allDay}
                  onChange={(e) => {
                    setDraftError(undefined);
                    onChange({ ...draft, allDay: e.target.checked });
                  }}
                />
              </div>
            </div>

            <DatePicker
              label="日期"
              layout="inline"
              size="sm"
              value={draft.date || null}
              required
              error={draftError === "date" ? "請選擇日期。" : undefined}
              onChange={(val) => {
                setDraftError(undefined);
                onChange({ ...draft, date: val ?? "" });
              }}
            />

            {!draft.allDay && (
              <>
                <TimePicker
                  label="開始"
                  layout="inline"
                  size="sm"
                  value={draft.startTime || null}
                  required
                  error={draftError === "start" ? "請填寫開始時間。" : undefined}
                  onChange={(val) => {
                    setDraftError(undefined);
                    onChange({ ...draft, startTime: val ?? "" });
                  }}
                />
                <TimePicker
                  label="結束"
                  layout="inline"
                  size="sm"
                  value={draft.endTime || null}
                  required
                  error={draftError === "end" ? "結束時間須晚於開始時間。" : undefined}
                  onChange={(val) => {
                    setDraftError(undefined);
                    onChange({ ...draft, endTime: val ?? "" });
                  }}
                />
              </>
            )}

            <div className={styles.repeatField}>
              <span className={styles.inlineLabel}>重複</span>
              <div ref={repeatAnchorRef} className={styles.repeatControlStack}>
                <SegmentedControl
                  label="重複週期"
                  size="sm"
                  fullWidth
                  options={repeatSegmentOptions}
                  value={draft.repeat}
                  onChange={(next) => {
                    if (next === "custom") {
                      const nextCustom =
                        draft.customRepeat ?? createCustomRepeatForKind("interval", draft.date);
                      onChange({ ...draft, repeat: "custom", customRepeat: nextCustom });
                      setCustomRepeatOpen(true);
                    } else {
                      setCustomRepeatOpen(false);
                      onChange({ ...draft, repeat: next });
                    }
                  }}
                />
                {draft.repeat === "custom" && (
                  <Button
                    variant="field"
                    size="sm"
                    trailingIcon="expand-more"
                    aria-haspopup="dialog"
                    aria-expanded={customRepeatOpen}
                    onClick={() => setCustomRepeatOpen((prev) => !prev)}
                  >
                    <span className={styles.repeatTriggerValue}>
                      <Icon name="repeat" size="sm" />
                      <span className={styles.repeatTriggerText}>
                        {formatRepeatSummary("custom", draft.customRepeat)}
                      </span>
                    </span>
                  </Button>
                )}
              </div>

              <AriaPopover
                triggerRef={repeatAnchorRef}
                isOpen={customRepeatOpen}
                onOpenChange={setCustomRepeatOpen}
                className={pickers.popup}
                placement="bottom end"
                offset={6}
              >
                <AriaDialog
                  ref={scrollFadeRef}
                  aria-label="自訂重複設定"
                  className={styles.repeatPopover}
                >
                  {(() => {
                    const custom =
                      draft.customRepeat ?? createCustomRepeatForKind("interval", draft.date);
                    const weekdayIndices =
                      weekStart === "mon" ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
                    const updateCustom = (nextCustom: CalendarCustomRepeat) =>
                      onChange({ ...draft, repeat: "custom", customRepeat: nextCustom });

                    return (
                      <>
                        <div className={styles.repeatPopoverHead}>
                          <span className={styles.repeatPopoverTitle}>自訂重複</span>
                          <IconButton
                            icon="close"
                            size="sm"
                            label="關閉自訂重複"
                            onClick={() => setCustomRepeatOpen(false)}
                          />
                        </div>

                        <SegmentedControl
                          label="自訂重複類型"
                          size="sm"
                          fullWidth
                          options={customRepeatModeOptions}
                          value={custom.kind}
                          onChange={(kind) =>
                            updateCustom(createCustomRepeatForKind(kind, draft.date))
                          }
                        />

                        {custom.kind === "interval" && (
                          <div className={styles.repeatModeBody}>
                            <div className={styles.repeatIntervalRow}>
                              <span>每隔</span>
                              <NumberField
                                label="間隔天數"
                                hideLabel
                                size="sm"
                                min={1}
                                max={365}
                                value={custom.interval}
                                onChange={(next) => {
                                  if (Number.isFinite(next) && next >= 1) {
                                    updateCustom({
                                      kind: "interval",
                                      interval: Math.min(365, Math.round(next)),
                                    });
                                  }
                                }}
                              />
                              <span>天重複</span>
                            </div>
                            <div className={styles.repeatPresetRow}>
                              {INTERVAL_PRESETS.map((days) => {
                                const active = custom.interval === days;
                                return (
                                  <Button
                                    key={days}
                                    size="sm"
                                    variant="outline"
                                    shape="pill"
                                    aria-pressed={active}
                                    onClick={() =>
                                      updateCustom({ kind: "interval", interval: days })
                                    }
                                  >
                                    每 {days} 天
                                  </Button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {custom.kind === "weekdays" && (
                          <div className={styles.repeatModeBody}>
                            <div className={styles.repeatGrid}>
                              {weekdayIndices.map((dayIdx) => {
                                const active = custom.weekdays.includes(dayIdx);
                                return (
                                  <Button
                                    key={dayIdx}
                                    size="sm"
                                    variant="outline"
                                    aria-pressed={active}
                                    aria-label={`星期${WEEKDAYS[dayIdx]}`}
                                    onClick={() => {
                                      const nextDays = active
                                        ? custom.weekdays.filter((d) => d !== dayIdx)
                                        : [...custom.weekdays, dayIdx];
                                      if (nextDays.length === 0) return;
                                      updateCustom({ kind: "weekdays", weekdays: nextDays });
                                    }}
                                  >
                                    {WEEKDAYS[dayIdx]}
                                  </Button>
                                );
                              })}
                            </div>
                            <div className={styles.repeatPresetRow}>
                              <Button
                                size="sm"
                                variant="outline"
                                shape="pill"
                                aria-pressed={
                                  custom.weekdays.length === 5 &&
                                    [1, 2, 3, 4, 5].every((d) => custom.weekdays.includes(d))
                                }
                                onClick={() =>
                                  updateCustom({ kind: "weekdays", weekdays: [1, 2, 3, 4, 5] })
                                }
                              >
                                平日
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                shape="pill"
                                aria-pressed={
                                  custom.weekdays.length === 2 &&
                                    custom.weekdays.includes(0) &&
                                    custom.weekdays.includes(6)
                                }
                                onClick={() => updateCustom({ kind: "weekdays", weekdays: [0, 6] })}
                              >
                                週末
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                shape="pill"
                                aria-pressed={custom.weekdays.length === 7}
                                onClick={() =>
                                  updateCustom({
                                    kind: "weekdays",
                                    weekdays: [0, 1, 2, 3, 4, 5, 6],
                                  })
                                }
                              >
                                每天
                              </Button>
                            </div>
                          </div>
                        )}

                        {custom.kind === "monthday" && (
                          <div className={styles.repeatModeBody}>
                            <div className={styles.repeatGrid}>
                              {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => {
                                const active = custom.days.includes(dayNum);
                                return (
                                  <Button
                                    key={dayNum}
                                    size="sm"
                                    variant="ghost"
                                    aria-pressed={active}
                                    aria-label={`每月 ${dayNum} 號`}
                                    onClick={() => {
                                      const nextDays = active
                                        ? custom.days.filter((d) => d !== dayNum)
                                        : [...custom.days, dayNum];
                                      if (nextDays.length === 0) return;
                                      updateCustom({ kind: "monthday", days: nextDays });
                                    }}
                                  >
                                    {dayNum}
                                  </Button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className={styles.repeatPopoverFoot}>
                          <span className={styles.repeatSummaryText}>
                            {formatRepeatSummary("custom", custom)}
                          </span>
                          <Button size="sm" onClick={() => setCustomRepeatOpen(false)}>
                            完成
                          </Button>
                        </div>
                      </>
                    );
                  })()}
                </AriaDialog>
              </AriaPopover>
            </div>
          </div>

          <div className={styles.formGroup}>
            <TextField
              label="地點"
              layout="inline"
              size="sm"
              value={draft.place}
              placeholder="例如：河濱公園"
              onChange={(e) => onChange({ ...draft, place: e.target.value })}
            />

            <div className={styles.memberField}>
              <span className={styles.inlineLabel}>成員</span>
              {(() => {
                const selectedMembers = orderedParticipants.filter((p) =>
                  draft.participantIds.includes(p.id),
                );
                const memberDisplayName = (p: CalendarParticipant) =>
                  p.id === selfParticipantId ? "我" : p.name;
                const summaryText =
                  selectedMembers.length === 0
                    ? "選擇參與成員"
                    : selectedMembers.length <= 3
                      ? selectedMembers.map(memberDisplayName).join("、")
                      : `${selectedMembers.slice(0, 2).map(memberDisplayName).join("、")} 等 ${selectedMembers.length} 人`;
                const allSelected =
                  orderedParticipants.length > 0 &&
                  selectedMembers.length === orderedParticipants.length;

                return (
                  <>
                    <Button
                      ref={memberTriggerRef}
                      variant="field"
                      size="sm"
                      trailingIcon="expand-more"
                      aria-haspopup="dialog"
                      aria-expanded={memberMenuOpen}
                      onClick={() => setMemberMenuOpen((prev) => !prev)}
                    >
                      <span className={styles.memberTriggerValue}>
                        {selectedMembers.length > 0 && (
                          <span className={styles.memberTriggerAvatars} aria-hidden="true">
                            {selectedMembers.slice(0, 3).map((person) => (
                              <span key={person.id} className={styles.memberTriggerAvatar}>
                                <Avatar name={person.name} src={person.src} size="sm" />
                              </span>
                            ))}
                          </span>
                        )}
                        <span
                          className={styles.memberTriggerText}
                          data-placeholder={selectedMembers.length === 0 || undefined}
                        >
                          {summaryText}
                        </span>
                      </span>
                    </Button>

                    <AriaPopover
                      triggerRef={memberTriggerRef}
                      isOpen={memberMenuOpen}
                      onOpenChange={setMemberMenuOpen}
                      className={pickers.popup}
                      placement="bottom end"
                      offset={6}
                    >
                      <AriaDialog
                        ref={scrollFadeRef}
                        aria-label="選擇參與成員"
                        className={styles.memberPopover}
                      >
                        <div className={styles.memberPopoverHead}>
                          <span>已選 {selectedMembers.length} 位</span>
                          <Button size="sm" variant="ghost"
                            onClick={() =>
                              onChange({
                                ...draft,
                                participantIds: allSelected
                                  ? defaultParticipantIds
                                  : orderedParticipants.map((p) => p.id),
                              })
                            }
                          >
                            {allSelected ? "只選自己" : "全選"}
                          </Button>
                        </div>

                        <div className={styles.memberOptionList}>
                          {orderedParticipants.map((person) => {
                            const selected = draft.participantIds.includes(person.id);
                            const isSelf = person.id === selfParticipantId;
                            return (
                              <button
                                key={person.id}
                                type="button"
                                className={styles.memberOptionBtn}
                                data-selected={selected || undefined}
                                aria-pressed={selected}
                                onClick={() =>
                                  onChange({
                                    ...draft,
                                    participantIds: selected
                                      ? draft.participantIds.filter((id) => id !== person.id)
                                      : [...draft.participantIds, person.id],
                                  })
                                }
                              >
                                <Avatar name={person.name} src={person.src} size="sm" />
                                <span className={styles.memberOptionCopy}>
                                  <span className={styles.memberOptionName}>
                                    {isSelf ? "我" : person.name}
                                  </span>
                                  <span className={styles.memberOptionSub}>
                                    {isSelf ? person.name : person.role}
                                  </span>
                                </span>
                                {selected && (
                                  <span className={styles.memberOptionCheck} aria-hidden="true">
                                    <Icon name="check" size="sm" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </AriaDialog>
                    </AriaPopover>
                  </>
                );
              })()}
            </div>

            <div className={styles.toggleRow}>
              <span className={styles.inlineLabel}>提醒標記</span>
              <div className={styles.toggleControl}>
                <Switch
                  size="sm"
                  label="提醒標記"
                  hideLabel
                  checked={draft.reminder}
                  onChange={(e) => onChange({ ...draft, reminder: e.target.checked })}
                />
              </div>
            </div>

            {draft.reminder && <Text muted small>僅標記這筆行程，不會傳送通知。</Text>}
            <TextArea
              label="備註"
              layout="inline"
              size="sm"
              value={draft.notes}
              placeholder="攜帶物品或集合說明"
              rows={3}
              onChange={(e) => onChange({ ...draft, notes: e.target.value })}
            />
          </div>
        </div>
      </Form>
    );
  }

  function renderEditorFooter(draft: DraftEvent, formId: string, onCancel: () => void) {
    return (
      <div className={styles.inspectorFooter}>
        {draftError === "storage" && <Alert tone="danger">行程未儲存。請檢查連線並重新整理後再試。</Alert>}
        <FormActions
          size="sm"
          form={formId}
          onCancel={onCancel}
          onDelete={draft.id ? () => setDeleting(events.find((item) => item.id === draft.id) ?? null) : undefined}
          submitLabel={draft.id ? "儲存變更" : "建立行程"}
        />
      </div>
    );
  }

  // Mobile sheet drag-down-to-dismiss handlers
  function onSheetPointerDown(e: PointerEvent<HTMLDivElement>) {
    dragStartRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onSheetPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartRef.current);
    setSheetDragY(dy);
  }

  function onSheetPointerUp() {
    if (sheetDragY > 90) {
      if (mobileTopSheet) {
        setMobileTopSheet(null);
      } else {
        setMobileEventId(null);
      }
    }
    dragStartRef.current = null;
    setSheetDragY(0);
  }

  const monthTitle = english
    ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", year: "numeric" }).format(
        new Date(selectedDate),
      )
    : `${selectedParts.year} 年 ${selectedParts.month} 月`;
  const periodTitle = view === "day" ? formatDateHeading(selectedDate) : monthTitle;

  const popoverCoords = popover
    ? clampPopoverPosition(popover.x, popover.y, 312, popover.kind === "quick-create" ? 230 : 290)
    : null;

  const MainEl = embedded ? "div" : "main";
  const PeriodHeadingEl = embedded || insetSidebar?.hasNavbar ? "h2" : "h1";
  const showDesktopUtilityPanel = isDesktop && utilityPanelOpen && (!inspector || isWideForBoth);
  const both = !!inspector && showDesktopUtilityPanel;
  const calendarRail = usePanelWidth(
    "月曆與篩選寬度", 288, 272, both ? Math.min(440, available - 932) : 440,
    display?.calendarWidth, onDisplayChange && ((calendarWidth) => onDisplayChange({ calendarWidth })),
  );
  const inspectorRail = usePanelWidth(
    "行程詳情寬度", 364, 324,
    Math.max(324, Math.min(540, both ? available - calendarRail.width - 568 : available - 440)),
    display?.inspectorWidth, onDisplayChange && ((inspectorWidth) => onDisplayChange({ inspectorWidth })), "left",
  );
  const isUtilityPanelExpanded = isDesktop ? showDesktopUtilityPanel : utilityDrawerOpen;

  function renderUtilityPanelBody(inDrawer: boolean) {
    return (
      <div className={inDrawer ? styles.drawerPanelBody : styles.utilityPanelBody}>
        <div className={styles.miniCalWrap}>
          <Calendar
            label="選擇日期"
            value={selectedDate}
            onChange={(date) => {
              setSelectedDate(date);
              setPopover(null);
              if (inDrawer) setUtilityDrawerOpen(false);
            }}
            isMarked={isMarked}
            weekStart={weekStart}
            locale={locale}
          />
        </div>

        <section className={styles.railSection} aria-label="行事曆分類">
          <div className={styles.sectionHead}>
            <h2 className={styles.groupLabel}>分類</h2>
            {enabledCats.length < categories.length && (
              <Button size="sm" variant="ghost"
                onClick={() => {
                  hideCategories([]);
                }}
              >
                全部顯示
              </Button>
            )}
          </div>
          <ul className={styles.filterList}>
            {categories.map((cat) => {
              const checked = enabledCats.includes(cat.id);
              return (
                <li key={cat.id} className={styles.filterItem}>
                  <Checkbox
                    size="sm"
                    label={cat.label}
                    checked={checked}
                    onChange={(e) => {
                      hideCategories(
                        e.target.checked
                          ? hidden.filter((id) => id !== cat.id)
                          : [...hidden, cat.id],
                      );
                    }}
                  />
                  <ColorPicker
                    trigger="swatch"
                    size="sm"
                    label={`變更${cat.label}顏色`}
                    value={cat.color.startsWith("#") ? cat.color : "#0EA5E9"}
                    presets={CATEGORY_PRESETS}
                    onChange={(hex) => {
                      const next = { ...colors, [cat.id]: hex };
                      setLocalColors(next);
                      onDisplayChange?.({ colors: next });
                    }}
                  />
                </li>
              );
            })}
          </ul>
        </section>

        {participants.length > 1 && (
          <section className={styles.railSection} aria-label="成員篩選">
            <div className={styles.sectionHead}>
              <h2 className={styles.groupLabel}>參與者</h2>
              {selectedParticipantId && (
                <Button size="sm" variant="ghost"
                  onClick={() => {
                    setSelectedParticipantId(null);
                    notify("已顯示全部成員行程", "info");
                  }}
                >
                  全部
                </Button>
              )}
            </div>
            <ul className={styles.memberFilterList}>
              {participants.map((person) => {
                const active = selectedParticipantId === person.id;
                const count = participantEventCounts.get(person.id) ?? 0;
                return (
                  <li key={person.id}>
                    <button
                      type="button"
                      className={styles.memberFilterBtn}
                      aria-pressed={active}
                      data-active={active || undefined}
                      data-no-press=""
                      onClick={() => {
                        const nextId = active ? null : person.id;
                        setSelectedParticipantId(nextId);
                        setPopover(null);
                        notify(
                          nextId ? `已篩選成員：${person.name}` : "已顯示全部成員行程",
                          "info",
                        );
                      }}
                    >
                      <Avatar name={person.name} src={person.src} size="sm" />
                      <span className={styles.navLabel}>{person.name}</span>
                      <span className={styles.memberCount}>{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={styles.workspace}
      data-embedded={embedded || undefined}
      data-in-shell={Boolean(insetSidebar) || undefined}
      style={
        {
          "--cols": visibleDays.length,
          "--hours": hourCount,
          "--hour-h": `${hourHeight}px`,
        } as CSSProperties
      }
    >
      {!embedded && !insetSidebar && (
        <a href={`#${mainId}`} className={styles.skip}>
          跳到主要內容
        </a>
      )}

      <div className={styles.layout} data-inspector={Boolean(inspector) || undefined}>
        {/* Left of Calendar (Right of Independent Inset Sidebar): Mini Calendar + Filters */}
        {showDesktopUtilityPanel && (
          <aside className={styles.utilityPanel} style={{ width: calendarRail.width }} aria-label="月曆與行程篩選">
            {calendarRail.handle}
            {renderUtilityPanelBody(false)}
          </aside>
        )}

        {/* Center Main Calendar Area (Inset rounded panel) */}
        <MainEl id={insetSidebar?.mainId ?? mainId} tabIndex={-1} className={styles.center}>
          {/* Desktop Toolbar */}
          <header className={styles.toolbar}>
            <div className={styles.toolbarLeft}>
              {insetSidebar && !insetSidebar.hasNavbar && <InsetSidebarTrigger />}
              <IconButton
                size="sm"
                icon="calendar-month-outline"
                label={isUtilityPanelExpanded ? "收合月曆與篩選面板" : "展開月曆與篩選面板"}
                aria-expanded={isUtilityPanelExpanded}
                aria-haspopup={isDesktop ? undefined : "dialog"}
                onClick={toggleUtilityPanel}
              />
              <span className={styles.headerSep} aria-hidden="true" />
              <PeriodHeadingEl className={styles.periodHeading}>{periodTitle}</PeriodHeadingEl>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedDate(defaultDate);
                  setPopover(null);
                }}
              >
                今天
              </Button>
              <div className={styles.navGroup}>
                <IconButton
                  icon="chevron-left"
                  size="sm"
                  label="上一段期間"
                  onClick={() => stepPeriod(-1)}
                />
                <IconButton
                  icon="chevron-right"
                  size="sm"
                  label="下一段期間"
                  onClick={() => stepPeriod(1)}
                />
              </div>
              {selectedParticipant && (
                <Button
                  size="sm"
                  variant="outline"
                  shape="pill"
                  trailingIcon="close"
                  aria-label={`清除成員篩選：${selectedParticipant.name}`}
                  onClick={() => {
                    setSelectedParticipantId(null);
                    notify("已顯示全部成員行程", "info");
                  }}
                >
                  <span>成員：{selectedParticipant.name}</span>
                </Button>
              )}
            </div>

            <div className={styles.toolbarRight}>
              <SegmentedControl
                label="檢視模式"
                size="sm"
                value={view}
                onChange={(next) => {
                  setView(next);
                  setPopover(null);
                }}
                options={[
                  { value: "day", label: "日" },
                  { value: "week", label: "週" },
                  { value: "month", label: "月" },
                ]}
              />
              <Button size="sm" icon="add" onClick={() => openCreateDrawer()}>
                新增行程
              </Button>
            </div>
          </header>

          {/* Mobile Header (Concept Image 4 + Inset Sidebar & Filter Triggers) */}
          <header className={styles.mobileHeader}>
            <div className={styles.mobileHeaderStart}>
              {insetSidebar && !insetSidebar.hasNavbar && <InsetSidebarTrigger />}
              <button
                type="button"
                className={styles.monthToggleBtn}
                aria-expanded={mobileMonthOpen}
                onClick={() => setMobileMonthOpen((prev) => !prev)}
              >
                <span>{monthTitle}</span>
                <Icon name="expand-more" size="sm" />
              </button>
            </div>
            <Stack direction="row" gap={4}>
              <Button variant="ghost" size="sm" onClick={() => setSelectedDate(defaultDate)}>
                今天
              </Button>
              <IconButton
                icon="calendar-month-outline"
                size="sm"
                label="開啟行事曆分類與成員篩選"
                aria-haspopup="dialog"
                aria-expanded={utilityDrawerOpen}
                onClick={() => setUtilityDrawerOpen(true)}
              />
              <IconButton
                icon="add"
                size="sm"
                variant="primary"
                label="新增行程"
                onClick={() => openCreateDrawer()}
              />
            </Stack>
          </header>

          {mobileMonthOpen && isMobile && (
            <div className={styles.mobileMiniCal}>
              <Calendar
                label="選擇日期"
                value={selectedDate}
                onChange={(date) => {
                  setSelectedDate(date);
                  setMobileMonthOpen(false);
                }}
                isMarked={isMarked}
                weekStart={weekStart}
                locale={locale}
              />
            </div>
          )}

          {/* Mobile Horizontal 7-Day Week Strip (Concept Image 4) */}
          <section className={styles.mobileStrip} aria-label="本週日期">
            <IconButton
              icon="chevron-left"
              size="sm"
              label="上一週"
              onClick={() => stepPeriod(-1)}
            />
            <div className={styles.stripDays}>
              {currentWeek.map((dayIso) => {
                const { day } = parseIso(dayIso);
                const selected = dayIso === selectedDate;
                const hasEvents = isMarked(dayIso);
                return (
                  <button
                    key={dayIso}
                    type="button"
                    className={styles.stripDayBtn}
                    data-selected={selected || undefined}
                    aria-label={formatDateHeading(dayIso)}
                    aria-pressed={selected}
                    onClick={() => setSelectedDate(dayIso)}
                  >
                    <span className={styles.stripWeekday}>{weekdays[weekdayOf(dayIso)]}</span>
                    <span className={styles.stripNum}>{day}</span>
                    {hasEvents && <span className={styles.stripDot} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <IconButton
              icon="chevron-right"
              size="sm"
              label="下一週"
              onClick={() => stepPeriod(1)}
            />
          </section>

          {isMobile && !isMarked(selectedDate) && (
            <div className={styles.noEvents}>{events.some((ev) => occursOn(ev, selectedDate)) ? "篩選後沒有行程" : "當天沒有行程"}</div>
          )}
          {/* Main View Body: Month vs Week/Day Time Grid */}
          {!isMobile && view === "month" ? (
            <div className={styles.monthGridWrap}>
              <div className={styles.monthScroll}>
                <div className={styles.monthWeekHeader} aria-hidden="true">
                  {weekdayOrder.map((w) => (
                    <span key={w}>
                      {!english && "週"}
                      {w}
                    </span>
                  ))}
                </div>
                <div className={styles.monthGrid}>
                  {monthCells.map((dayIso) => {
                    const { month, day } = parseIso(dayIso);
                    const outside = month !== selectedParts.month;
                    const dayEvents = visibleEvents
                      .filter((ev) => occursOn(ev, dayIso))
                      .sort((a, b) => a.startTime.localeCompare(b.startTime));
                    return (
                      <div
                        key={dayIso}
                        className={styles.monthCell}
                        data-outside={outside || undefined}
                      >
                        <button
                          type="button"
                          className={styles.monthDayBtn}
                          aria-label={formatDateHeading(dayIso)}
                          data-selected={dayIso === selectedDate || undefined}
                          onClick={() => {
                            setSelectedDate(dayIso);
                            setView("day");
                          }}
                        >
                          {day}
                        </button>
                        {dayEvents.slice(0, 3).map((ev) => {
                          const color = catMap.get(ev.categoryId)?.color ?? "var(--chart-1)";
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              className={styles.monthEventChip}
                              style={{ "--ev-color": color } as CSSProperties}
                              onClick={(e) => openEventSurface(ev, dayIso, e)}
                            >
                              <span
                                className={styles.catDot}
                                style={{ background: color }}
                                aria-hidden="true"
                              />
                              <span className={styles.monthEventText}>
                                {ev.allDay ? ev.title : `${formatTime(ev.startTime)} ${ev.title}`}
                              </span>
                            </button>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <span className={styles.monthMore}>還有 {dayEvents.length - 3} 筆</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.gridWrap}>
              {/* Single scroll container keeps Day Header, All-Day Strip, and Time Grid columns pixel-aligned */}
              <div className={styles.timeScroll}>
                <div className={styles.stickyGridHead}>
                  {/* Desktop Day Column Headers */}
                  <div className={styles.dayHeaderRow}>
                    <div className={styles.tzCell}>{offset}</div>
                    {visibleDays.map((dayIso) => {
                      const { day } = parseIso(dayIso);
                      const wd = weekdayOf(dayIso);
                      const isToday = dayIso === defaultDate;
                      const isTodayCol = !isMobile && view === "week" && isToday;

                      const isSelected = dayIso === selectedDate;
                      return (
                        <button
                          key={dayIso}
                          type="button"
                          className={styles.dayHeaderCell}
                          aria-label={formatDateHeading(dayIso)}
                          aria-pressed={isSelected}
                          data-today={isToday || undefined}
                          data-today-col={isTodayCol || undefined}
                          data-selected={isSelected || undefined}
                          onClick={() => setSelectedDate(dayIso)}
                        >
                          <span className={styles.dayWeekday}>
                            {!english && "週"}
                            {weekdays[wd]}
                          </span>
                          <span className={styles.dayNumber}>{day}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Optional All-Day Strip */}
                  {hasAllDay && (
                    <div className={styles.allDayRow}>
                      <div className={styles.allDayLabel}>全天</div>
                      {visibleDays.map((dayIso) => {
                        const isTodayCol = !isMobile && view === "week" && dayIso === defaultDate;
                        const allDayEvents = visibleEvents.filter(
                          (ev) => occursOn(ev, dayIso) && ev.allDay,
                        );
                        return (
                          <div
                            key={dayIso}
                            className={styles.allDayCell}
                            data-today-col={isTodayCol || undefined}
                          >
                            {allDayEvents.map((ev) => {
                              const color = catMap.get(ev.categoryId)?.color ?? "var(--chart-1)";
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  className={styles.allDayChip}
                                  onClick={(e) => openEventSurface(ev, dayIso, e)}
                                >
                                  <span
                                    className={styles.catDot}
                                    style={{ background: color }}
                                    aria-hidden="true"
                                  />
                                  <span className={styles.allDayChipText}>{ev.title}</span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 24-Hour Time Grid */}
                <div className={styles.timeGrid}>
                  <div className={styles.timeGutter} aria-hidden="true">
                    {Array.from({ length: hourCount }, (_, i) => {
                      const hour = startHour + i;
                      return (
                        <span
                          key={hour}
                          className={styles.hourLabel}
                          style={{ top: `${i === 0 ? 12 : i * hourHeight}px` }}
                        >
                          {timeFormat === "12h"
                            ? `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`
                            : `${String(hour).padStart(2, "0")}:00`}
                        </span>
                      );
                    })}
                  </div>

                  {nowTop !== null && visibleDays.includes(defaultDate) && (
                    <>
                      <span
                        className={styles.nowBadge}
                        style={{ top: `${nowTop}px` }}
                        aria-hidden="true"
                      >
                        {formatTime(currentTime)}
                      </span>
                      <div
                        className={styles.nowLine}
                        style={{ top: `${nowTop}px` }}
                        aria-hidden="true"
                      />
                    </>
                  )}

                  {visibleDays.map((dayIso) => {
                    const isTodayCol = !isMobile && view === "week" && dayIso === defaultDate;
                    const timed = visibleEvents.filter((ev) => occursOn(ev, dayIso) && !ev.allDay);
                    const placed = layoutDayEvents(timed, startHour, endHour, hourHeight);
                    return (
                      <div
                        key={dayIso}
                        className={styles.dayCol}
                        data-today-col={isTodayCol || undefined}
                      >
                        {Array.from({ length: hourCount }, (_, i) => {
                          const hour = startHour + i;
                          return (
                            <button
                              key={hour}
                              type="button"
                              className={styles.hourSlot}
                              data-slot={`${dayIso}-${hour}`}
                              tabIndex={slotDay === dayIso && slotHour === hour ? 0 : -1}
                              onFocus={() => setFocusedSlot({ date: dayIso, hour })}
                              onKeyDown={(e) => {
                                if (
                                  ![
                                    "ArrowLeft",
                                    "ArrowRight",
                                    "ArrowDown",
                                    "ArrowUp",
                                    "Home",
                                    "End",
                                  ].includes(e.key)
                                )
                                  return;
                                e.preventDefault();
                                const index = visibleDays.indexOf(dayIso);
                                const day =
                                  e.key === "ArrowLeft"
                                    ? index - 1
                                    : e.key === "ArrowRight"
                                      ? index + 1
                                      : index;
                                const next =
                                  e.key === "Home"
                                    ? startHour
                                    : e.key === "End"
                                      ? endHour
                                      : e.key === "ArrowUp"
                                        ? hour - 1
                                        : e.key === "ArrowDown"
                                          ? hour + 1
                                          : hour;
                                rootRef.current
                                  ?.querySelector<HTMLButtonElement>(
                                    `[data-slot="${visibleDays[day]}-${next}"]`,
                                  )
                                  ?.focus();
                              }}
                              aria-label={`於 ${dayIso} ${String(hour).padStart(2, "0")}:00 新增行程`}
                              onClick={(e) => openSlotCreate(dayIso, hour, e)}
                            />
                          );
                        })}

                        {placed.map(({ event, col, cols, top, height }) => {
                          const color = catMap.get(event.categoryId)?.color ?? "var(--chart-1)";
                          const isSelected =
                            (popover?.kind === "event" && popover.eventId === event.id) ||
                            inspector?.draft.id === event.id ||
                            mobileEventId === event.id;
                          const people = event.participantIds
                            .map((id) => participantMap.get(id))
                            .filter((p): p is CalendarParticipant => Boolean(p));
                          const widthPct = 100 / cols;
                          const leftPct = col * widthPct;

                          return (
                            <button
                              key={event.id}
                              type="button"
                              className={styles.eventBlock}
                              data-selected={isSelected || undefined}
                              style={
                                {
                                  "--ev-color": color,
                                  top: `${top + 1}px`,
                                  height: `${height}px`,
                                  left: `calc(${leftPct}% + 3px)`,
                                  width: `calc(${widthPct}% - 6px)`,
                                } as CSSProperties
                              }
                              onClick={(e) => openEventSurface(event, dayIso, e)}
                            >
                              <div className={styles.eventBlockHead}>
                                <span
                                  className={styles.catDot}
                                  style={{ background: color }}
                                  aria-hidden="true"
                                />
                                <span className={styles.eventBlockTitle}>{event.title}</span>
                              </div>
                              <span className={styles.eventBlockTime}>
                                {formatTime(event.startTime)} – {formatTime(event.endTime)}
                              </span>
                              {height >= 76 && event.place && (
                                <span className={styles.eventBlockMeta}>{event.place}</span>
                              )}
                              {height >= 116 &&
                                (isMobile || view === "day" || !inspector) &&
                                people.length > 0 && (
                                  <div className={styles.eventAvatars}>
                                    <AvatarGroup items={people} size="sm" max={3} />
                                  </div>
                                )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </MainEl>

        {/* Desktop Right Sibling Drawer (Event Inspector / Editor) */}
        {!isMobile && inspector && (
          <aside
            className={styles.inspector}
            style={{ width: inspectorRail.width }}
            aria-label={inspector.kind === "create" ? "新增行程抽屜" : "行程詳情抽屜"}
          >
            {inspectorRail.handle}
            <div className={styles.inspectorHeader}>
              <div className={styles.popoverTitleWrap}>
                <span
                  className={styles.catDot}
                  style={{
                    background: catMap.get(inspector.draft.categoryId)?.color ?? "var(--chart-1)",
                  }}
                  aria-hidden="true"
                />
                <h2 className={styles.inspectorTitle}>
                  {inspector.kind === "create" ? "新增行程" : "編輯行程"}
                </h2>
              </div>
              <IconButton
                icon="close"
                size="sm"
                label="關閉側欄"
                onClick={() => setInspector(null)}
              />
            </div>
            <div className={styles.inspectorBody}>
              {renderEditorForm(
                inspector.draft,
                (next) => setInspector({ ...inspector, draft: next }),
                editorFormId,
              )}
            </div>
            {renderEditorFooter(inspector.draft, editorFormId, () => setInspector(null))}
          </aside>
        )}
      </div>

      {/* Desktop Floating Popover portaled to document.body (avoids container-type fixed-block offset) */}
      {!isMobile &&
        popover &&
        popoverCoords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            className={styles.popover}
            role="dialog"
            aria-label={popover.kind === "event" ? "行程摘要" : "快速新增行程"}
            style={{ left: `${popoverCoords.left}px`, top: `${popoverCoords.top}px` }}
          >
            {popover.kind === "event" && popoverEvent ? (
              <>
                <div className={styles.popoverHeader}>
                  <div className={styles.popoverTitleWrap}>
                    <span
                      className={styles.catDot}
                      style={{
                        background: catMap.get(popoverEvent.categoryId)?.color ?? "var(--chart-1)",
                      }}
                      aria-hidden="true"
                    />
                    <h3 className={styles.popoverTitle}>{popoverEvent.title}</h3>
                  </div>
                  <IconButton
                    icon="close"
                    size="sm"
                    label="關閉摘要"
                    onClick={() => setPopover(null)}
                  />
                </div>

                <div className={styles.detailList}>
                  <div className={styles.detailRowTop}>
                    <Icon name="schedule" />
                    <div className={styles.detailStack}>
                      <span className={styles.detailPrimary}>
                        {formatDateHeading(selectedDate)}
                      </span>
                      <span className={styles.detailSecondary}>
                        {popoverEvent.allDay
                          ? "全天行程"
                          : `${formatTime(popoverEvent.startTime)} – ${formatTime(popoverEvent.endTime)}`}
                        {popoverEvent.repeat && popoverEvent.repeat !== "none"
                          ? `，${formatRepeatSummary(popoverEvent.repeat, popoverEvent.customRepeat)}`
                          : ""}
                      </span>
                    </div>
                  </div>

                  {popoverEvent.place && (
                    <div className={styles.detailRow}>
                      <Icon name="location-on-outline" />
                      <span className={styles.detailPrimary}>{popoverEvent.place}</span>
                    </div>
                  )}

                  {popoverEvent.participantIds.length > 0 && (
                    <div className={styles.detailRow}>
                      <Icon name="group-outline" />
                      <div className={styles.popoverParticipants}>
                        {popoverEvent.participantIds.map((pid) => {
                          const person = participantMap.get(pid);
                          if (!person) return null;
                          return (
                            <span key={pid} className={styles.popoverPerson}>
                              <Avatar name={person.name} src={person.src} size="sm" />
                              <span>{person.name}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {popoverEvent.notes && (
                    <div className={styles.detailRowTop}>
                      <Icon name="article-outline" />
                      <span className={styles.detailSecondary}>{popoverEvent.notes}</span>
                    </div>
                  )}
                </div>

                <div className={styles.popoverActions}>
                  <div className={styles.popoverActionsStart}>
                    <IconButton
                      icon={popoverEvent.reminder ? "notifications" : "notifications-outline"}
                      size="sm"
                      label={popoverEvent.reminder ? "移除提醒標記" : "加入提醒標記"}
                      aria-pressed={Boolean(popoverEvent.reminder)}
                      onClick={() => toggleReminder(popoverEvent.id)}
                    />
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    icon="delete-outline"
                    aria-haspopup="dialog"
                    onClick={() => setDeleting(popoverEvent)}
                  >
                    刪除
                  </Button>
                  <Button
                    size="sm"
                    icon="edit-outline"
                    onClick={() => {
                      setPopover(null);
                      openInspector({ kind: "edit", draft: eventToDraft(popoverEvent) });
                    }}
                  >
                    編輯詳情
                  </Button>
                </div>
              </>
            ) : popover.kind === "quick-create" ? (
              <Form
                label="快速新增行程"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!quickTitle.trim()) return;
                  commitDraft({
                    ...emptyDraft(
                      popover.date,
                      categories[0]?.id ?? "general",
                      popover.startTime,
                      popover.endTime,
                      defaultParticipantIds,
                    ),
                    title: quickTitle.trim(),
                  });
                }}
              >
                <div className={styles.popoverHeader}>
                  <h3 className={styles.popoverTitle}>快速新增</h3>
                  <IconButton
                    icon="close"
                    size="sm"
                    label="關閉"
                    onClick={() => setPopover(null)}
                  />
                </div>

                <TextField
                  label="行程名稱"
                  size="sm"
                  placeholder="輸入行程標題"
                  error={draftError === "storage" ? "行程未儲存，請檢查連線並重新整理。" : undefined}
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  required
                />

                <Text small muted>
                  {formatDateHeading(popover.date)} {formatTime(popover.startTime)} –{" "}
                  {formatTime(popover.endTime)}
                </Text>

                <div className={styles.popoverActions}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const draft = {
                        ...emptyDraft(
                          popover.date,
                          categories[0]?.id ?? "general",
                          popover.startTime,
                          popover.endTime,
                          defaultParticipantIds,
                        ),
                        title: quickTitle.trim(),
                      };
                      setPopover(null);
                      openInspector({ kind: "create", draft });
                    }}
                  >
                    完整設定
                  </Button>
                  <Button type="submit" size="sm" disabled={!quickTitle.trim()}>
                    建立
                  </Button>
                </div>
              </Form>
            ) : null}
          </div>,
          document.body,
        )}

      {/* Mobile Bottom Sheet Level 1 + Stacked Level 2 portaled to document.body (Concept Image 4) */}
      {isMobile &&
        (mobileEvent || mobileTopSheet) &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className={styles.sheetBackdrop}
              aria-hidden="true"
              onClick={() => {
                if (mobileTopSheet) {
                  setMobileTopSheet(null);
                } else {
                  setMobileEventId(null);
                }
              }}
            />

            {/* Level 1: Event Detail Sheet */}
            {mobileEvent && (
              <section
                className={styles.sheetLayer}
                ref={detailRef}
                inert={!!mobileTopSheet}
                role="dialog"
                aria-modal="true"
                aria-label={mobileEvent.title}
                data-receded={Boolean(mobileTopSheet) || undefined}
                style={
                  !mobileTopSheet && sheetDragY > 0
                    ? { transform: `translateY(${sheetDragY}px)` }
                    : undefined
                }
              >
                <div
                  className={styles.sheetHandleArea}
                  onPointerDown={onSheetPointerDown}
                  onPointerMove={onSheetPointerMove}
                  onPointerUp={onSheetPointerUp}
                  onPointerCancel={onSheetPointerUp}
                >
                  <span className={styles.sheetHandle} />
                </div>

                <div className={styles.sheetHead}>
                  <Stack gap={4}>
                    <div className={styles.popoverTitleWrap}>
                      <span
                        className={styles.catDot}
                        style={{
                          background: catMap.get(mobileEvent.categoryId)?.color ?? "var(--chart-1)",
                        }}
                        aria-hidden="true"
                      />
                      <h2 className={styles.popoverTitle}>{mobileEvent.title}</h2>
                    </div>
                    {mobileEvent.notes && (
                      <Text small muted>
                        {mobileEvent.notes}
                      </Text>
                    )}
                  </Stack>
                  <IconButton
                    icon="close"
                    size="sm"
                    label="關閉詳情"
                    onClick={() => setMobileEventId(null)}
                  />
                </div>

                <div className={styles.sheetBody}>
                  {mobileEvent.participantIds.length > 0 && (
                    <div className={styles.sheetSection}>
                      {mobileEvent.participantIds.map((pid) => {
                        const person = participantMap.get(pid);
                        if (!person) return null;
                        return (
                          <div key={pid} className={styles.memberRow}>
                            <div className={styles.memberMeta}>
                              <Avatar name={person.name} src={person.src} />
                              <div className={styles.memberInfo}>
                                <span className={styles.memberName}>{person.name}</span>
                                <span className={styles.memberRole}>{person.role}</span>
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setMobileTopSheet({
                                  kind: "participant",
                                  participantId: person.id,
                                })
                              }
                            >
                              詳情
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className={styles.detailList}>
                    {mobileEvent.place && (
                      <div className={styles.detailRow}>
                        <Icon name="location-on-outline" />
                        <Stack gap={4}>
                          <Text small muted>
                            地點
                          </Text>
                          <Text>{mobileEvent.place}</Text>
                        </Stack>
                      </div>
                    )}

                    <div className={styles.detailRow}>
                      <Icon name="schedule" />
                      <Stack gap={4}>
                        <Text small muted>
                          時間
                        </Text>
                        <Text>
                          {mobileEvent.allDay
                            ? "全天行程"
                            : `${formatTime(mobileEvent.startTime)} – ${formatTime(mobileEvent.endTime)}`}
                        </Text>
                        <Text small muted>
                          {formatDateHeading(selectedDate)}
                        </Text>
                      </Stack>
                    </div>

                    {mobileEvent.repeat && mobileEvent.repeat !== "none" && (
                      <div className={styles.detailRow}>
                        <Icon name="repeat" />
                        <Stack gap={4}>
                          <Text small muted>
                            重複
                          </Text>
                          <Text>
                            {formatRepeatSummary(mobileEvent.repeat, mobileEvent.customRepeat)}
                          </Text>
                        </Stack>
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.sheetFoot}>
                  <Button
                    size="sm"
                    icon="edit-outline"
                    onClick={() =>
                      setMobileTopSheet({
                        kind: "edit",
                        draft: eventToDraft(mobileEvent),
                      })
                    }
                  >
                    編輯行程
                  </Button>
                  <Stack direction="row" gap={4}>
                    <IconButton
                      icon={mobileEvent.reminder ? "notifications" : "notifications-outline"}
                      size="sm"
                      label={mobileEvent.reminder ? "移除提醒標記" : "加入提醒標記"}
                      aria-pressed={Boolean(mobileEvent.reminder)}
                      onClick={() => toggleReminder(mobileEvent.id)}
                    />
                    <IconButton
                      icon="delete-outline"
                      variant="danger"
                      size="sm"
                      label="刪除行程"
                      aria-haspopup="dialog"
                      onClick={() => setDeleting(mobileEvent)}
                    />
                  </Stack>
                </div>
              </section>
            )}

            {/* Level 2 Stacked Sheet: Participant Profile OR Full Event Editor */}
            {mobileTopSheet && (
              <section
                className={styles.sheetLayerTop}
                ref={sheetRef}
                role="dialog"
                aria-modal="true"
                aria-label={
                  mobileTopSheet.kind === "participant"
                    ? `${activeParticipant?.name ?? "成員"}詳情`
                    : mobileTopSheet.draft.id
                      ? "編輯行程"
                      : "新增行程"
                }
                style={sheetDragY > 0 ? { transform: `translateY(${sheetDragY}px)` } : undefined}
              >
                <div
                  className={styles.sheetHandleArea}
                  onPointerDown={onSheetPointerDown}
                  onPointerMove={onSheetPointerMove}
                  onPointerUp={onSheetPointerUp}
                  onPointerCancel={onSheetPointerUp}
                >
                  <span className={styles.sheetHandle} />
                </div>

                {mobileTopSheet.kind === "participant" && activeParticipant ? (
                  <>
                    <div className={styles.sheetHead}>
                      <div className={styles.memberMeta}>
                        <Avatar
                          name={activeParticipant.name}
                          src={activeParticipant.src}
                          size="lg"
                        />
                        <div className={styles.memberInfo}>
                          <span className={styles.memberName}>{activeParticipant.name}</span>
                          <Badge size="sm" tone="info">
                            {activeParticipant.role}
                          </Badge>
                        </div>
                      </div>
                      <IconButton
                        icon="close"
                        size="sm"
                        label="返回行程詳情"
                        onClick={() => setMobileTopSheet(null)}
                      />
                    </div>

                    <div className={styles.sheetBody}>
                      <Tabs
                        label="成員資訊分頁"
                        size="sm"
                        items={[
                          {
                            label: "基本資訊",
                            content: (
                              <dl className={styles.kvList}>
                                <div className={styles.kvItem}>
                                  <dt>身分</dt>
                                  <dd>{activeParticipant.role}</dd>
                                </div>
                                <div className={styles.kvItem}>
                                  <dt>聯絡電話</dt>
                                  <dd>{activeParticipant.phone ?? "—"}</dd>
                                </div>
                                <div className={styles.kvItem}>
                                  <dt>備註</dt>
                                  <dd>{activeParticipant.note ?? "—"}</dd>
                                </div>
                              </dl>
                            ),
                          },
                          {
                            label: "參與行程",
                            content: (() => {
                              const joined = events.filter((ev) =>
                                ev.participantIds.includes(activeParticipant.id),
                              );
                              return joined.length ? (
                                <Stack gap={12}>
                                  {joined.map((ev) => (
                                    <div key={ev.id} className={styles.kvItem}>
                                      <Text>{ev.title}</Text>
                                      <Text small muted>
                                        {ev.date} {ev.allDay ? "全天" : formatTime(ev.startTime)}
                                      </Text>
                                    </div>
                                  ))}
                                </Stack>
                              ) : (
                                <EmptyState message="尚未安排共同行程。" />
                              );
                            })(),
                          },
                        ]}
                      />
                    </div>
                  </>
                ) : mobileTopSheet.kind === "edit" ? (
                  <>
                    <div className={styles.sheetHead}>
                      <div className={styles.popoverTitleWrap}>
                        <span
                          className={styles.catDot}
                          style={{
                            background:
                              catMap.get(mobileTopSheet.draft.categoryId)?.color ??
                              "var(--chart-1)",
                          }}
                          aria-hidden="true"
                        />
                        <h2 className={styles.popoverTitle}>
                          {mobileTopSheet.draft.id ? "編輯行程" : "新增行程"}
                        </h2>
                      </div>
                      <IconButton
                        icon="close"
                        size="sm"
                        label="關閉表單"
                        onClick={() => setMobileTopSheet(null)}
                      />
                    </div>
                    <div className={styles.sheetBody}>
                      {renderEditorForm(
                        mobileTopSheet.draft,
                        (next) => setMobileTopSheet({ kind: "edit", draft: next }),
                        `${editorFormId}-mobile`,
                      )}
                    </div>
                    {renderEditorFooter(mobileTopSheet.draft, `${editorFormId}-mobile`, () =>
                      setMobileTopSheet(null),
                    )}
                  </>
                ) : null}
              </section>
            )}
          </>,
          document.body,
        )}

      {/* Mobile & Compact Tablet Calendar Utility Drawer */}
      <ConfirmDialog
        title="刪除行程"
        message={deleting?.repeat && deleting.repeat !== "none"
          ? `確定刪除「${deleting.title}」的所有重複行程嗎？`
          : `確定刪除「${deleting?.title}」嗎？`}
        confirmLabel="確認刪除"
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteEvent(deleting.id);
          setDeleting(null);
        }}
      />
      <Drawer
        title="月曆與篩選"
        open={!isDesktop && utilityDrawerOpen}
        onClose={() => setUtilityDrawerOpen(false)}
        side="right"
      >
        {renderUtilityPanelBody(true)}
      </Drawer>

      {!onNotify && toast}
    </div>
  );
}
