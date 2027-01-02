"use client";

import {
  type CalendarCustomRepeat,
  type CalendarEvent,
  type CalendarRepeat,
  occursOn,
} from "@/domain/calendar";
import { ConfirmDialog, FormActions } from "../../patterns/actions";
import { useDraftStore, useExitPrompt, useUnsavedChanges } from "../../patterns/unsaved-changes";

import { usePanelWidth } from "../../composites/layout/resize";

import {
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Dialog as AriaDialog, Popover as AriaPopover } from "react-aria-components";
import { Avatar, Badge, Button, Icon, IconButton, Text } from "../../primitives/base";
import { AvatarGroup } from "../../composites/display/avatar-group";
import {
  Alert,
  Dialog,
  Drawer,
  EmptyState,
  type Notify,
  useToast,
} from "../../composites/feedback/feedback";
import { Skeleton } from "../../composites/feedback/skeleton";
import { Checkbox, Form, SegmentedControl, Switch, TextArea, TextField } from "../../primitives/fields";
import { ColorPicker, NumberField } from "../../composites/forms/inputs";
import { InsetSidebarTrigger, useInsetSidebar } from "../../patterns/inset-shell";
import { Stack } from "../../composites/layout/layout";
import { Disclosure, Tabs } from "../../composites/layout/navigation";
import { timeLabel } from "../../foundations/time";
import { Calendar, DatePicker, Select, TimePicker } from "../../composites/forms/pickers";
import pickers from "../../composites/forms/pickers.module.css";
import { scrollFadeRef } from "../../foundations/scroll-fade";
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
  recordError?: string;
  recordUnconfirmed?: boolean;
  currentTime?: string;
  categories: readonly CalendarCategory[];
  participants: readonly CalendarParticipant[];
  currentParticipantId?: string;
  events: readonly CalendarEvent[];
  preferences?: Partial<CalendarPreferences>;
  loading?: boolean;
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
  | { kind: "quick-create"; x: number; y: number };

type InspectorState = { kind: "create" | "edit"; draft: DraftEvent; original: DraftEvent };

function editorFor(draft: DraftEvent): InspectorState {
  return { kind: draft.id ? "edit" : "create", draft, original: draft };
}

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

function formatRepeatSummary(repeat: CalendarRepeat | undefined, custom?: CalendarCustomRepeat): string {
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

/** Group collisions using the rendered minimum block height as well as the actual times. */
function layoutDayEvents(
  items: readonly CalendarEvent[],
  startHour: number,
  endHour: number,
  hourHeight: number,
  maxColumns: number,
  minimumHeight: number,
) {
  const rangeStart = startHour * 60;
  const rangeEnd = (endHour + 1) * 60;
  const minimumMinutes = Math.ceil((60 * (minimumHeight + 3)) / hourHeight);
  const sorted = items
    .map((event) => {
      const start = Math.min(timeToMinutes(event.startTime), rangeEnd - minimumMinutes);
      const end = Math.max(start + minimumMinutes, timeToMinutes(event.endTime));
      return { event, start, end, col: 0 };
    })
    .filter(({ start, end }) => end > rangeStart && start < rangeEnd)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const clusters: { rows: typeof sorted; ends: number[]; end: number }[] = [];
  for (const row of sorted) {
    let cluster = clusters.at(-1);
    if (!cluster || row.start >= cluster.end) {
      cluster = { rows: [], ends: [], end: row.end };
      clusters.push(cluster);
    }
    const free = cluster.ends.findIndex((end) => end <= row.start);
    row.col = free < 0 ? cluster.ends.length : free;
    cluster.ends[row.col] = row.end;
    cluster.end = Math.max(cluster.end, row.end);
    cluster.rows.push(row);
  }

  return clusters.flatMap(({ rows, ends, end }) => {
    const group = ends.length > maxColumns ? rows.map(({ event }) => event) : undefined;
    return (group ? rows.slice(0, 1) : rows).map((row) => ({
      event: row.event,
      group,
      col: row.col,
      cols: group ? 1 : ends.length,
      top: ((row.start - rangeStart) * hourHeight) / 60,
      height: (((group ? end : row.end) - row.start) * hourHeight) / 60 - 3,
    }));
  });
}

function clampPopoverPosition(anchorX: number, anchorY: number, width: number, height: number) {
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

function CategoryDot({ color }: { color: string }) {
  return <span className={styles.catDot} style={{ background: color }} aria-hidden="true" />;
}

function EventDetailRows({
  event,
  dateHeadingText,
  formatTime,
  participantMap,
  variant = "compact",
}: {
  event: CalendarEvent;
  dateHeadingText: string;
  formatTime: (value: string) => string;
  participantMap: ReadonlyMap<string, CalendarParticipant>;
  variant?: "compact" | "sheet";
}) {
  const timeText = event.allDay
    ? "全天行程"
    : `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;
  const repeatText =
    event.repeat && event.repeat !== "none"
      ? formatRepeatSummary(event.repeat, event.customRepeat)
      : null;

  if (variant === "sheet") {
    return (
      <div className={styles.detailList}>
        {event.place && (
          <div className={styles.detailRow}>
            <Icon name="location-on-outline" />
            <Stack gap={4}>
              <Text small muted>
                地點
              </Text>
              <Text>{event.place}</Text>
            </Stack>
          </div>
        )}
        <div className={styles.detailRow}>
          <Icon name="schedule" />
          <Stack gap={4}>
            <Text small muted>
              時間
            </Text>
            <Text>{timeText}</Text>
            <Text small muted>
              {dateHeadingText}
            </Text>
          </Stack>
        </div>
        {repeatText && (
          <div className={styles.detailRow}>
            <Icon name="repeat" />
            <Stack gap={4}>
              <Text small muted>
                重複
              </Text>
              <Text>{repeatText}</Text>
            </Stack>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.detailList}>
      <div className={styles.detailRowTop}>
        <Icon name="schedule" />
        <div className={styles.detailStack}>
          <span className={styles.detailPrimary}>{dateHeadingText}</span>
          <span className={styles.detailSecondary}>
            {timeText}
            {repeatText ? `，${repeatText}` : ""}
          </span>
        </div>
      </div>

      {event.place && (
        <div className={styles.detailRow}>
          <Icon name="location-on-outline" />
          <span className={styles.detailPrimary}>{event.place}</span>
        </div>
      )}

      {event.participantIds.length > 0 && (
        <div className={styles.detailRow}>
          <Icon name="group-outline" />
          <div className={styles.popoverParticipants}>
            {event.participantIds.map((pid) => {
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

      {event.notes && (
        <div className={styles.detailRowTop}>
          <Icon name="article-outline" />
          <span className={styles.detailSecondary}>{event.notes}</span>
        </div>
      )}
    </div>
  );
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
  recordError,
  recordUnconfirmed,
  currentTime = "09:45",
  categories: initialCategories,
  participants,
  currentParticipantId,
  events: initialEvents,
  preferences,
  loading = false,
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
  const [reminder, setReminder] = useState<CalendarEvent | null>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [overlap, setOverlap] = useState<{ date: string; ids: string[] }>();
  const store = useDraftStore<{ editor: InspectorState; createdId: string }>("event");
  const [pending, setPending] = useState<"save" | "delete" | "reminder" | "undo">();
  const writing = useRef(false);
  const [initialDraft] = useState(() => initialCreate ? store.read() : undefined);
  const createdId = useRef(initialDraft?.createdId ?? "");
  const [restored, setRestored] = useState(!!initialDraft);
  const lastField = useRef<HTMLElement | null>(null);
  const [draftError, setDraftError] = useState<"title" | "date" | "start" | "end">();
  const [failed, setFailed] = useState<"save" | "delete" | "reminder">();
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

  // One draft survives quick entry, both inspectors, filters and layout changes.
  const [editor, setEditor] = useState<InspectorState | null>(() =>
    initialCreate
      ? initialDraft?.editor ?? editorFor(
          emptyDraft(
            initialDate ?? defaultDate,
            initialCategories[0]?.id ?? "general",
            "10:00",
            "11:00",
            defaultParticipantIds,
          ),
        )
      : null,
  );
  const dirty = !!editor && JSON.stringify(editor.draft) !== JSON.stringify(editor.original);
  const changes = {
    pending: !!pending,
    save: () => !!editor && store.save({ editor, createdId: createdId.current }, editor.original.id),
    discard: () => store.clear(editor?.original.id),
  };
  const exit = useExitPrompt("離開行程編輯？", changes);
  const discard = exit.open;
  useUnsavedChanges(dirty || !!pending, changes);
  const currentEvent = editor?.original.id && events.find((ev) => ev.id === editor.original.id);
  const conflict =
    editor?.original.id &&
    (!currentEvent || JSON.stringify(eventToDraft(currentEvent)) !== JSON.stringify(editor.original));
  const [mobileMonthOpen, setMobileMonthOpen] = useState(false);
  const [mobileEventId, setMobileEventId] = useState<string | null>(null);
  const [participantDetail, setParticipantDetail] = useState<string | null>(null);
  const [sheetDragY, setSheetDragY] = useState(0);
  const dragStartRef = useRef<number | null>(null);

  const { notify: localNotify, toast } = useToast();
  const notify = onNotify ?? localNotify;

  const isMobile = layoutTier === "mobile";
  const isDesktop = layoutTier === "desktop";
  const quick = popover?.kind === "quick-create" ? editor?.draft : null;
  const inspector = quick ? null : editor;
  const mobileTopSheet = editor
    ? { kind: "edit" as const, draft: editor.draft }
    : participantDetail
      ? { kind: "participant" as const, participantId: participantDetail }
      : null;
  const showUtilityDrawer = !isDesktop;

  // Track container width before paint so mobile mode never flashes multi-day cells
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const nextTier: LayoutTier = width <= 768 ? "mobile" : width <= 1024 ? "compact" : "desktop";
      setLayoutTier(nextTier);
      setAvailable(width);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  function resumeEditor() {
    const last = lastField.current;
    const field = last?.isConnected
      ? last
      : document.getElementById(editorFormId)?.querySelector<HTMLElement>("input:not([type=hidden])");
    field?.focus({ preventScroll: true });
  }

  function toggleUtilityPanel() {
    setPopover(null);
    if (showUtilityDrawer) {
      setUtilityDrawerOpen((prev) => !prev);
    } else {
      const next = !utilityPanelOpen;
      setLocalPanel(next);
      onDisplayChange?.({ calendarPanel: next });
      if (editor) resumeEditor();
    }
  }

  useLayoutEffect(() => {
    if (!showUtilityDrawer) setUtilityDrawerOpen(false);
    if (isMobile) setPopover(null);
    else {
      setMobileEventId(null);
      setParticipantDetail(null);
    }
  }, [isMobile, showUtilityDrawer]);

  const sheetRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const surfaceKind = isMobile
    ? (mobileTopSheet?.kind ?? (mobileEventId ? "detail" : null))
    : (popover?.kind ?? inspector?.kind);
  const surfaceId =
    editor?.original.id ?? mobileEventId ?? (popover?.kind === "event" ? popover.eventId : "");
  const surface = surfaceKind && `${surfaceKind}-${surfaceId}`;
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

  function requestChange(proceed: () => void) {
    if (writing.current) return;
    if (dirty) exit.request(proceed);
    else {
      if (editor) store.clear(editor.original.id);
      proceed();
    }
  }

  function clearEditor() {
    setEditor(null);
    setRestored(false);
    setFailed(undefined);
    setDraftError(undefined);
    setCustomRepeatOpen(false);
    setMemberMenuOpen(false);
    setPopover(null);
    createdId.current = "";
    lastField.current = null;
  }

  function dismissSheet() {
    if (writing.current) return;
    if (editor) requestChange(clearEditor);
    else if (participantDetail) setParticipantDetail(null);
    else setMobileEventId(null);
  }

  const handleEscape = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      event.isComposing ||
      deleting ||
      reminder ||
      discard ||
      overlap ||
      customRepeatOpen ||
      memberMenuOpen ||
      utilityDrawerOpen
    )
      return;
    const dialog = event.target instanceof Element ? event.target.closest('[role="dialog"]') : null;
    if (
      dialog &&
      ![sheetRef.current, detailRef.current, popoverRef.current].includes(dialog as HTMLElement)
    )
      return;
    if (isMobile && (mobileTopSheet || mobileEventId)) dismissSheet();
    else if (popover?.kind === "event" && !writing.current) setPopover(null);
    else if (editor) requestChange(clearEditor);
    else if (mobileMonthOpen) setMobileMonthOpen(false);
  });

  const handleOutside = useEffectEvent((event: globalThis.PointerEvent) => {
    if (
      popover?.kind !== "event" ||
      discard ||
      deleting ||
      reminder ||
      pending ||
      overlap ||
      !(event.target instanceof Node) ||
      popoverRef.current?.contains(event.target)
    )
      return;
    setPopover(null);
  });
  useEffect(() => {
    document.addEventListener("keydown", handleEscape);
    document.addEventListener("pointerdown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, []);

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

  const monthCells = useMemo(() => monthGridDates(selectedDate, weekStart), [selectedDate, weekStart]);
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

  function startEditor(draft: DraftEvent, anchor?: { x: number; y: number }) {
    clearEditor();
    const saved = store.read(draft.id);
    createdId.current = saved?.createdId ?? "";
    setRestored(!!saved);
    setEditor(saved?.editor ?? editorFor(draft));
    if (anchor && !saved) setPopover({ kind: "quick-create", ...anchor });
  }

  function updateDraft(draft: DraftEvent) {
    if (!writing.current) setEditor((current) => current && { ...current, draft });
  }

  function openCreateDrawer() {
    if (editor?.kind === "create") {
      if (quick) setPopover(null);
      else resumeEditor();
      return;
    }
    requestChange(() => {
      setMobileEventId(null);
      startEditor(
        emptyDraft(
          selectedDate,
          categories[0]?.id ?? "general",
          "10:00",
          "11:00",
          defaultParticipantIds,
        ),
      );
    });
  }

  function openEventSurface(ev: CalendarEvent, date: string, e: MouseEvent<HTMLElement>) {
    e.stopPropagation();
    if (editor?.draft.id === ev.id) {
      resumeEditor();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    requestChange(() => {
      setSelectedDate(date);
      setFailed(undefined);
      if (isMobile) {
        setMobileEventId(ev.id);
      } else if (editor || ev.focusLevel === "detail" || overlap) {
        startEditor(eventToDraft(ev));
      } else {
        setPopover({ kind: "event", eventId: ev.id, x: rect.right, y: rect.top });
      }
    });
  }

  function openSlotCreate(date: string, hour: number, e: MouseEvent<HTMLButtonElement>) {
    const startTime = minutesToTime(hour * 60);
    const endTime = minutesToTime((hour + 1) * 60);
    if (
      editor?.kind === "create" &&
      editor.draft.date === date &&
      editor.draft.startTime === startTime
    ) {
      resumeEditor();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    requestChange(() => {
      setSelectedDate(date);
      const draft = emptyDraft(
        date,
        categories[0]?.id ?? "general",
        startTime,
        endTime,
        defaultParticipantIds,
      );
      startEditor(draft, isMobile || editor ? undefined : { x: rect.right, y: rect.top });
    });
  }

  async function write(kind: NonNullable<typeof pending>, update: EventUpdate) {
    if (writing.current) return false;
    writing.current = true;
    setFailed(undefined);
    setPending(kind);
    try {
      const result = await setEvents(update);
      if (result !== false) return true;
    } catch {
      // The caller keeps the same draft and operation ID available for retry.
    } finally {
      setPending(undefined);
      writing.current = false;
    }
    if (kind !== "undo") setFailed(kind);
    return false;
  }

  const writeError = conflict ? (
    <Alert tone="warning">
      {currentEvent
        ? `這筆行程已更新為「${currentEvent.title}」，${currentEvent.date}，${currentEvent.allDay ? "全天" : formatTime(currentEvent.startTime)}。請先核對草稿，再重新開啟行程。`
        : "這筆行程已移除。請先保留草稿內容，再關閉表單。"}
    </Alert>
  ) : (
    failed && (
      <Alert tone="danger">
        {!recordUnconfirmed &&
          (failed === "save"
            ? "行程未儲存。"
            : failed === "delete"
              ? "行程未刪除。"
              : "提醒標記未儲存。")}
        {recordError ?? "請檢查連線後再試一次。"}
      </Alert>
    )
  );

  async function commitDraft(draft: DraftEvent) {
    if (writing.current || discard || deleting || reminder || conflict) return;
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) return setDraftError("title");
    if (!draft.date) return setDraftError("date");
    if (!draft.allDay && !draft.startTime) return setDraftError("start");
    if (!draft.allDay && (!draft.endTime || draft.endTime <= draft.startTime))
      return setDraftError("end");

    createdId.current ||= draft.id || crypto.randomUUID?.() || String(Date.now());
    const next: CalendarEvent = {
      ...draft,
      id: createdId.current,
      title: cleanTitle,
      startTime: draft.startTime || "10:00",
      endTime: draft.endTime || "11:00",
      customRepeat: draft.repeat === "custom" ? draft.customRepeat : undefined,
      place: draft.place.trim() || undefined,
      notes: draft.notes.trim() || undefined,
      focusLevel: events.find((ev) => ev.id === draft.id)?.focusLevel ?? "detail",
    };
    const saved = await write("save", (prev) =>
      prev.some((event) => event.id === next.id)
        ? prev.map((event) => (event.id === next.id ? next : event))
        : [...prev, next],
    );
    if (!saved) return;
    store.clear(draft.id);
    clearEditor();
    if (!draft.id || !occursOn(next, selectedDate)) setSelectedDate(next.date);
    if (hidden.includes(next.categoryId)) hideCategories(hidden.filter((id) => id !== next.categoryId));
    if (selectedParticipantId && !next.participantIds.includes(selectedParticipantId))
      setSelectedParticipantId(null);
    if (!isMobile && view === "week" && !showWeekends && [0, 6].includes(weekdayOf(next.date)))
      setView("day");
    notify(`已${draft.id ? "儲存" : "新增"}「${cleanTitle}」`, "success");
    setMobileEventId(null);
  }

  async function deleteEvent(id: string) {
    const index = events.findIndex((ev) => ev.id === id);
    const target = index >= 0 ? events[index] : null;
    if (conflict || !target || !(await write("delete", (prev) => prev.filter((ev) => ev.id !== id))))
      return;
    store.clear(id);
    clearEditor();
    setMobileEventId(null);
    notify(`已刪除「${target.title}」`, {
      tone: "info",
      duration: 6000,
      action: {
        label: "復原",
        onClick: async () => {
          const restored = await write("undo", (prev) => {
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
  }

  async function toggleReminder(id: string) {
    const target = events.find((ev) => ev.id === id);
    const nextReminder = !target?.reminder;
    const saved = await write("reminder", (prev) =>
      prev.map((ev) => (ev.id === id ? { ...ev, reminder: nextReminder } : ev)),
    );
    if (!saved) return;
    if (target) {
      notify(
        nextReminder ? `已標記「${target.title}」。` : `已移除「${target.title}」的提醒標記。`,
        "info",
      );
    }
  }

  function renderEditorForm(draft: DraftEvent, onChange: (next: DraftEvent) => void, formId: string) {
    return (
      <Form
        id={formId}
        onFocus={(event) => {
          lastField.current = event.target;
        }}
        label={draft.id ? "編輯行程" : "新增行程"}
        onSubmit={(e) => {
          e.preventDefault();
          commitDraft(draft);
        }}
      >
        <div className={styles.formSections} inert={!!pending}>
          {restored && <Text muted small>已載入行程草稿</Text>}
          {draft.id && events.some((ev) => ev.id === draft.id && ev.repeat && ev.repeat !== "none") && (
            <Text muted small>
              正在編輯整組重複行程，日期為首次行程的日期。
            </Text>
          )}
          <div className={styles.formGroup}>
            <TextField
              label="行程名稱"
              value={draft.title}
              required
              error={draftError === "title" ? "請輸入行程名稱。" : undefined}
              onChange={(e) => {
                setDraftError(undefined);
                onChange({ ...draft, title: e.target.value });
              }}
            />

            <div className={styles.dateRow}>
              <DatePicker
                label="日期"
                value={draft.date || null}
                required
                error={draftError === "date" ? "請選擇日期。" : undefined}
                onChange={(val) => {
                  setDraftError(undefined);
                  onChange({ ...draft, date: val ?? "" });
                }}
              />
              <div className={styles.allDayToggle}>
                <Switch
                  label="全天行程"
                  checked={draft.allDay}
                  onChange={(e) => {
                    setDraftError(undefined);
                    onChange({ ...draft, allDay: e.target.checked });
                  }}
                />
              </div>
            </div>

            {!draft.allDay && (
              <div className={styles.fieldPair}>
                <TimePicker
                  label="開始"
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
                  value={draft.endTime || null}
                  required
                  error={draftError === "end" ? "結束時間須晚於開始時間。" : undefined}
                  onChange={(val) => {
                    setDraftError(undefined);
                    onChange({ ...draft, endTime: val ?? "" });
                  }}
                />
              </div>
            )}

            <div className={styles.repeatField}>
              <span className={styles.inlineLabel}>重複</span>
              <div ref={repeatAnchorRef} className={styles.repeatControlStack}>
                <SegmentedControl
                  label="重複週期"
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
                          onChange={(kind) => updateCustom(createCustomRepeatForKind(kind, draft.date))}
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
                                    onClick={() => updateCustom({ kind: "interval", interval: days })}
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

          <div className={styles.fieldPair}>
            <Select
              label="分類"
              value={draft.categoryId}
              onChange={(val) => val && onChange({ ...draft, categoryId: val })}
              options={categories.map((cat) => ({ value: cat.id, label: cat.label, color: cat.color }))}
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
                      aria-label={`成員，${summaryText}`}
                      trailingIcon="expand-more"
                      aria-haspopup="dialog"
                      aria-expanded={memberMenuOpen}
                      onClick={() => setMemberMenuOpen((prev) => !prev)}
                    >
                      <span
                        className={styles.memberTriggerText}
                        data-placeholder={selectedMembers.length === 0 || undefined}
                      >
                        {summaryText}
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
                          <Button
                            size="sm"
                            variant="ghost"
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
          </div>

          <Disclosure
            key={draft.id}
            title="地點、提醒與備註"
            scrollOnOpen
            defaultOpen={Boolean(draft.place || draft.reminder || draft.notes)}
          >
            <div className={styles.formGroup}>
              <TextField
                label="地點"
                value={draft.place}
                onChange={(e) => onChange({ ...draft, place: e.target.value })}
              />
              <div className={styles.toggleRow}>
                <Switch
                  label="提醒標記"
                  aria-describedby={`${formId}-reminder`}
                  checked={draft.reminder}
                  onChange={(e) => onChange({ ...draft, reminder: e.target.checked })}
                />
                <span id={`${formId}-reminder`}><Text muted small>不會發通知</Text></span>
              </div>
              <TextArea
                label="備註"
                value={draft.notes}
                rows={3}
                onChange={(e) => onChange({ ...draft, notes: e.target.value })}
              />
            </div>
          </Disclosure>
        </div>
      </Form>
    );
  }

  function renderEditorFooter(draft: DraftEvent, formId: string, onCancel: () => void) {
    return (
      <div className={styles.inspectorFooter}>
        {writeError}
        <FormActions
          pending={pending === "save"}
          disabled={!!pending || !!conflict}
          form={formId}
          onCancel={onCancel}
          onDelete={
            draft.id && !conflict
              ? () => setDeleting(events.find((item) => item.id === draft.id) ?? null)
              : undefined
          }
          submitLabel={draft.id ? "儲存變更" : "建立行程"}
        />
      </div>
    );
  }

  // Mobile sheet drag-down-to-dismiss handlers
  function onSheetPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (writing.current || !e.isPrimary) return;
    dragStartRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onSheetPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartRef.current);
    setSheetDragY(dy);
  }

  function onSheetPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.type !== "pointercancel" && sheetDragY > 90 && !writing.current) dismissSheet();
    dragStartRef.current = null;
    setSheetDragY(0);
  }

  const monthTitle = english
    ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", year: "numeric" }).format(
        new Date(selectedDate),
      )
    : `${selectedParts.year} 年 ${selectedParts.month} 月`;
  const periodTitle = view === "day" ? formatDateHeading(selectedDate) : monthTitle;
  const weekRange = new Intl.DateTimeFormat(english ? "en-US" : "zh-TW", {
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  }).formatRange(new Date(currentWeek[0]), new Date(currentWeek[6]));

  const popoverCoords = popover?.kind === "event"
    ? clampPopoverPosition(popover.x, popover.y, 324, 364)
    : null;

  const MainEl = embedded ? "div" : "main";
  const PeriodHeadingEl = embedded || insetSidebar?.hasNavbar ? "h2" : "h1";
  const showDesktopUtilityPanel = isDesktop && utilityPanelOpen;
  const calendarRail = usePanelWidth(
    "月曆與篩選寬度",
    288,
    272,
    440,
    display?.calendarWidth,
    onDisplayChange && ((calendarWidth) => onDisplayChange({ calendarWidth })),
  );
  const inspectorRail = usePanelWidth(
    "行程詳情寬度",
    416,
    324,
    540,
    display?.inspectorWidth,
    onDisplayChange && ((inspectorWidth) => onDisplayChange({ inspectorWidth })),
    "left",
  );
  const isUtilityPanelExpanded = showUtilityDrawer ? utilityDrawerOpen : showDesktopUtilityPanel;
  const gridWidth = available - (showDesktopUtilityPanel ? calendarRail.width : 0);
  const dayWidth = (gridWidth - (timeFormat === "12h" ? 98 : 76)) / visibleDays.length;
  const maxColumns = Math.max(1, Math.floor(dayWidth / 120));
  const daysInView =
    !isMobile && view === "month"
      ? monthCells.filter((day) => parseIso(day).month === selectedParts.month)
      : visibleDays;
  const filtering = !!selectedParticipantId || hidden.length > 0;
  const empty = !daysInView.some(isMarked);
  const noMatches =
    filtering && empty && daysInView.some((day) => events.some((item) => occursOn(item, day)));

  function showOverlap(date: string, items: readonly CalendarEvent[]) {
    setOverlap({ date, ids: items.map(({ id }) => id) });
  }
  const eventById = useMemo(() => new Map(events.map((event) => [event.id, event])), [events]);
  const overlapItems = overlap?.ids.flatMap((id) => eventById.get(id) ?? []) ?? [];
  const eventTime = (item: CalendarEvent) =>
    item.allDay ? "全天" : `${formatTime(item.startTime)} – ${formatTime(item.endTime)}`;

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
              if (inDrawer) {
                setUtilityDrawerOpen(false);
                if (editor) requestAnimationFrame(resumeEditor);
              }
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
              <Button
                size="sm"
                variant="ghost"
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
                        e.target.checked ? hidden.filter((id) => id !== cat.id) : [...hidden, cat.id],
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
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSelectedParticipantId(null);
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
                      onClick={() => {
                        const nextId = active ? null : person.id;
                        setSelectedParticipantId(nextId);
                        setPopover(null);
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
      data-time={timeFormat}
      aria-busy={(loading && events.length > 0) || undefined}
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

      <div className={styles.layout}>
        {/* Left of Calendar (Right of Independent Inset Sidebar): Mini Calendar + Filters */}
        {showDesktopUtilityPanel && (
          <aside
            className={styles.utilityPanel}
            style={{ width: calendarRail.width }}
            aria-label="月曆與行程篩選"
          >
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
                aria-haspopup={showUtilityDrawer ? "dialog" : undefined}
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
              <Button size="sm" icon="add" disabled={!!pending || loading} onClick={openCreateDrawer}>
                新增行程
              </Button>
            </div>
          </header>

          {/* Compact date navigation */}
          <header className={styles.mobileHeader}>
            <div className={styles.mobileHeaderStart}>
              {insetSidebar && !insetSidebar.hasNavbar && <InsetSidebarTrigger />}
              <button
                type="button"
                className={styles.monthToggleBtn}
                aria-expanded={mobileMonthOpen}
                onClick={() => setMobileMonthOpen((prev) => !prev)}
              >
                <span>{english ? monthTitle : `${selectedParts.year}年${selectedParts.month}月`}</span>
                <Icon name="expand-more" size="sm" />
              </button>
            </div>
            <Stack direction="row" gap={12}>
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
                disabled={!!pending || loading}
                onClick={openCreateDrawer}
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

          <section className={styles.mobileStrip} aria-label="本週日期">
            <div className={styles.weekNav}>
              <IconButton icon="chevron-left" size="sm" label="上一週" onClick={() => stepPeriod(-1)} />
              <span aria-live="polite">{weekRange}</span>
              <IconButton icon="chevron-right" size="sm" label="下一週" onClick={() => stepPeriod(1)} />
            </div>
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
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={(event) => {
                      const offsets: Record<string, number> = {
                        ArrowLeft: -1,
                        ArrowRight: 1,
                        ArrowUp: -7,
                        ArrowDown: 7,
                      };
                      const next =
                        event.key === "Home"
                          ? currentWeek[0]
                          : event.key === "End"
                            ? currentWeek[6]
                            : offsets[event.key]
                              ? addDays(dayIso, offsets[event.key])
                              : undefined;
                      if (!next) return;
                      event.preventDefault();
                      setSelectedDate(next);
                      requestAnimationFrame(() => {
                        rootRef.current
                          ?.querySelector<HTMLElement>("[data-strip-date][aria-pressed=true]")
                          ?.focus();
                      });
                    }}
                    data-strip-date={dayIso}
                    aria-current={dayIso === defaultDate ? "date" : undefined}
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
          </section>

          {loading && !events.length ? (
            <div className={styles.gridLoading}>
              <Skeleton
                label="正在載入行程"
                variant={isMobile || view === "day" ? "list" : "calendar"}
              />
            </div>
          ) : (
            <>
              {(noMatches || (empty && (isMobile || view === "day"))) && (
                <EmptyState
                  size="sm"
                  icon="calendar-month-outline"
                  message={noMatches ? "篩選後沒有行程。" : "這天沒有行程。"}
                  action={
                    noMatches && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          hideCategories([]);
                          setSelectedParticipantId(null);
                        }}
                      >
                        清除篩選
                      </Button>
                    )
                  }
                />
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
                                  <CategoryDot color={color} />
                                  <span className={styles.monthEventText}>
                                    {ev.allDay ? ev.title : `${formatTime(ev.startTime)} ${ev.title}`}
                                  </span>
                                </button>
                              );
                            })}
                            {dayEvents.length > 3 && (
                              <button
                                type="button"
                                className={styles.monthMore}
                                aria-haspopup="dialog"
                                onClick={() => showOverlap(dayIso, dayEvents)}
                              >
                                還有 {dayEvents.length - 3} 筆
                              </button>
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
                                {allDayEvents.length > 2 ? (
                                  <button
                                    type="button"
                                    className={styles.allDayChip}
                                    aria-haspopup="dialog"
                                    onClick={() => showOverlap(dayIso, allDayEvents)}
                                  >
                                    {allDayEvents.length} 筆行程
                                  </button>
                                ) : (
                                  allDayEvents.map((ev) => {
                                    const color = catMap.get(ev.categoryId)?.color ?? "var(--chart-1)";
                                    return (
                                      <button
                                        key={ev.id}
                                        type="button"
                                        className={styles.allDayChip}
                                        onClick={(e) => openEventSurface(ev, dayIso, e)}
                                      >
                                        <CategoryDot color={color} />
                                        <span className={styles.allDayChipText}>{ev.title}</span>
                                      </button>
                                    );
                                  })
                                )}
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
                        const placed = layoutDayEvents(
                          timed,
                          startHour,
                          endHour,
                          hourHeight,
                          maxColumns,
                          isMobile ? 44 : 29,
                        );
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

                            {placed.map(({ event, group, col, cols, top, height }) => {
                              if (group) {
                                return (
                                  <button
                                    type="button"
                                    key={event.id}
                                    className={styles.collision}
                                    aria-label={`${group.length} 筆行程`}
                                    aria-haspopup="dialog"
                                    style={{ top: top + 1, height }}
                                    onClick={() => showOverlap(dayIso, group)}
                                  >
                                    <strong>{group.length} 筆行程</strong>
                                    {height > 60 && dayWidth >= 112 && (
                                      <span>{group.map((item) => item.title).join("、")}</span>
                                    )}
                                  </button>
                                );
                              }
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
                                  aria-label={`${event.title}，${eventTime(event)}，${catMap.get(event.categoryId)?.label ?? ""}`}
                                  data-short={height < 54 || undefined}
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
                                    <CategoryDot color={color} />
                                    <span className={styles.eventBlockTitle}>{event.title}</span>
                                  </div>
                                  {height >= 54 && (
                                    <span className={styles.eventBlockTime}>
                                      {dayWidth / cols < (timeFormat === "12h" ? 154 : 108)
                                        ? formatTime(event.startTime)
                                        : eventTime(event)}
                                    </span>
                                  )}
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
            </>
          )}
        </MainEl>

      </div>

      {!isMobile && inspector && (
        <Drawer
          open
          title={inspector.kind === "create" ? "新增行程" : "編輯行程"}
          width={inspectorRail.width}
          pending={!!pending}
          onClose={() => requestChange(clearEditor)}
          footer={renderEditorFooter(inspector.draft, editorFormId, () => requestChange(clearEditor))}
        >
          {inspectorRail.handle}
          {renderEditorForm(inspector.draft, updateDraft, editorFormId)}
        </Drawer>
      )}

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
            aria-label="行程摘要"
            style={{
              left: popoverCoords.left,
              top: popoverCoords.top,
              maxHeight: `calc(100dvh - ${popoverCoords.top + 12}px)`,
            }}
          >
            {popover.kind === "event" && popoverEvent ? (
              <>
                <div className={styles.popoverHeader}>
                  <div className={styles.popoverTitleWrap}>
                    <CategoryDot
                      color={catMap.get(popoverEvent.categoryId)?.color ?? "var(--chart-1)"}
                    />
                    <h3 className={styles.popoverTitle}>{popoverEvent.title}</h3>
                  </div>
                  <IconButton
                    icon="close"
                    size="sm"
                    label="關閉摘要"
                    disabled={!!pending}
                    onClick={() => setPopover(null)}
                  />
                </div>

                <EventDetailRows
                  event={popoverEvent}
                  dateHeadingText={formatDateHeading(selectedDate)}
                  formatTime={formatTime}
                  participantMap={participantMap}
                />

                <div className={styles.detailCaption}>
                  <Text small>{catMap.get(popoverEvent.categoryId)?.label}</Text>
                  <Text muted small>
                    提醒標記不會發通知
                  </Text>
                </div>
                {writeError}
                <div className={styles.popoverActions}>
                  <div className={styles.popoverActionsStart}>
                    <IconButton
                      icon={popoverEvent.reminder ? "notifications" : "notifications-outline"}
                      size="sm"
                      label={popoverEvent.reminder ? "移除提醒標記" : "加入提醒標記"}
                      disabled={!!pending}
                      aria-busy={pending === "reminder" || undefined}
                      aria-pressed={Boolean(popoverEvent.reminder)}
                      aria-haspopup="dialog"
                      onClick={() => setReminder(popoverEvent)}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    tone="danger"
                    size="sm"
                    icon="delete-outline"
                    aria-haspopup="dialog"
                    disabled={!!pending}
                    onClick={() => setDeleting(popoverEvent)}
                  >
                    刪除
                  </Button>
                  <Button
                    size="sm"
                    disabled={!!pending}
                    icon="edit-outline"
                    onClick={() => {
                      setPopover(null);
                      startEditor(eventToDraft(popoverEvent));
                    }}
                  >
                    編輯詳情
                  </Button>
                </div>
              </>
            ) : null}
          </div>,
          document.body,
        )}
      {!isMobile && quick && (
        <Dialog title="快速新增行程" open pending={!!pending} onClose={() => requestChange(clearEditor)}>
          <Form
            label="快速新增行程"
            onSubmit={(e) => {
              e.preventDefault();
              commitDraft(quick);
            }}
          >
            <div className={styles.formGroup}>
              <TextField
                label="行程名稱"
                error={draftError === "title" ? "請輸入行程名稱。" : undefined}
                value={quick.title}
                disabled={!!pending}
                onChange={(e) => {
                  setDraftError(undefined);
                  updateDraft({ ...quick, title: e.target.value });
                }}
                required
              />
              <Text small muted>
                {formatDateHeading(quick.date)} {formatTime(quick.startTime)} –{" "}
                {formatTime(quick.endTime)}
              </Text>
              {writeError}
              <FormActions
                size="sm"
                cancelLabel="完整設定"
                onCancel={() => setPopover(null)}
                pending={pending === "save"}
                disabled={!!pending}
                submitLabel="建立"
              />
            </div>
          </Form>
        </Dialog>
      )}

      {/* Keep the detail sheet under the editor to restore the previous view on cancel. */}
      {isMobile &&
        (mobileEvent || mobileTopSheet) &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div className={styles.sheetBackdrop} aria-hidden="true" onClick={dismissSheet} />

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
                  <div className={styles.popoverTitleWrap}>
                    <CategoryDot color={catMap.get(mobileEvent.categoryId)?.color ?? "var(--chart-1)"} />
                    <h2 className={styles.popoverTitle}>{mobileEvent.title}</h2>
                  </div>
                  <IconButton
                    icon="close"
                    size="sm"
                    label="關閉詳情"
                    disabled={!!pending}
                    onClick={() => setMobileEventId(null)}
                  />
                </div>

                <div className={styles.sheetBody}>
                  {mobileEvent.notes && <Text muted>{mobileEvent.notes}</Text>}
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
                              onClick={() => setParticipantDetail(person.id)}
                            >
                              詳情
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <EventDetailRows
                    variant="sheet"
                    event={mobileEvent}
                    dateHeadingText={formatDateHeading(selectedDate)}
                    formatTime={formatTime}
                    participantMap={participantMap}
                  />
                </div>

                <div className={styles.sheetCaption}>
                  <Text small>{catMap.get(mobileEvent.categoryId)?.label}</Text>
                  <Text muted small>
                    提醒標記不會發通知
                  </Text>
                </div>
                {!mobileTopSheet && writeError}
                <div className={styles.sheetFoot}>
                  <Button
                    size="sm"
                    disabled={!!pending}
                    icon="edit-outline"
                    onClick={() => startEditor(eventToDraft(mobileEvent))}
                  >
                    編輯行程
                  </Button>
                  <Stack direction="row" gap={12}>
                    <IconButton
                      icon={mobileEvent.reminder ? "notifications" : "notifications-outline"}
                      size="sm"
                      label={mobileEvent.reminder ? "移除提醒標記" : "加入提醒標記"}
                      disabled={!!pending}
                      aria-busy={pending === "reminder" || undefined}
                      aria-pressed={Boolean(mobileEvent.reminder)}
                      aria-haspopup="dialog"
                      onClick={() => setReminder(mobileEvent)}
                    />
                    <IconButton
                      icon="delete-outline"
                      variant="secondary"
                      tone="danger"
                      size="sm"
                      label="刪除行程"
                      aria-haspopup="dialog"
                      disabled={!!pending}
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
                        <Avatar name={activeParticipant.name} src={activeParticipant.src} size="lg" />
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
                        onClick={() => setParticipantDetail(null)}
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
                      <h2 className={styles.popoverTitle}>
                        {mobileTopSheet.draft.id ? "編輯行程" : "新增行程"}
                      </h2>
                      <IconButton
                        icon="close"
                        size="sm"
                        label="關閉表單"
                        disabled={!!pending}
                        onClick={dismissSheet}
                      />
                    </div>
                    <div className={styles.sheetBody}>
                      {renderEditorForm(mobileTopSheet.draft, updateDraft, `${editorFormId}-mobile`)}
                    </div>
                    {renderEditorFooter(mobileTopSheet.draft, `${editorFormId}-mobile`, dismissSheet)}
                  </>
                ) : null}
              </section>
            )}
          </>,
          document.body,
        )}

      <Dialog
        title={
          overlap ? `${formatDateHeading(overlap.date)}，${overlapItems.length} 筆行程` : "行程清單"
        }
        open={!!overlap}
        onClose={() => setOverlap(undefined)}
      >
        <ul className={styles.overlapList}>
          {overlapItems.map((item) => {
            const category = catMap.get(item.categoryId);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.overlapItem}
                  onClick={(event) => {
                    if (overlap) openEventSurface(item, overlap.date, event);
                    setOverlap(undefined);
                  }}
                >
                  <strong>{item.title}</strong>
                  <span>{eventTime(item)}</span>
                  {category && (
                    <span>
                      <CategoryDot color={category.color} />
                      {category.label}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Dialog>
      {exit.dialog}
      <ConfirmDialog
        title={reminder?.reminder ? "移除提醒標記？" : "加入提醒標記？"}
        message={`將${reminder?.reminder ? "移除" : "加入"}「${reminder?.title}」的提醒標記。標記不會發送通知。`}
        confirmLabel={reminder?.reminder ? "移除標記" : "加入標記"}
        tone={reminder?.reminder ? "warning" : "info"}
        open={!!reminder}
        onClose={() => setReminder(null)}
        onConfirm={async () => {
          if (reminder && events.some((row) => row.id === reminder.id && row.reminder === reminder.reminder)) {
            await toggleReminder(reminder.id);
          }
          setReminder(null);
        }}
      />
      <ConfirmDialog
        title="刪除行程"
        message={(
          deleting?.repeat && deleting.repeat !== "none"
            ? `將刪除「${deleting.title}」的所有重複行程。可在通知消失前復原。`
            : `刪除「${deleting?.title}」後，可以在通知消失前復原。`
        ) + (dirty || (deleting && store.read(deleting.id)) ? "這筆行程的草稿也會捨棄。" : "")}
        confirmLabel="確認刪除"
        tone="danger"
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteEvent(deleting.id);
          setDeleting(null);
        }}
      />
      <Drawer
        title="月曆與篩選"
        open={showUtilityDrawer && utilityDrawerOpen}
        onClose={() => {
          setUtilityDrawerOpen(false);
          if (editor) requestAnimationFrame(resumeEditor);
        }}
        side="right"
      >
        {renderUtilityPanelBody(true)}
      </Drawer>

      {!onNotify && toast}
    </div>
  );
}
