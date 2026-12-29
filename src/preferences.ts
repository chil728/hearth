import { z } from "zod";
import { lanes, overviewModules, systemModules, type BoardModules } from "./boards";

function board(modules: BoardModules) {
  const ids = Object.keys(modules);
  const tile = z.strictObject({
    id: z.string().refine((id) => ids.includes(id)),
    lane: z.enum(lanes),
    width: z.int().min(20).max(100),
    height: z.union([z.literal(0), z.int().min(80).max(1200)]),
    hidden: z.boolean(),
  });
  return z.strictObject({
    split: z.int().min(20).max(80),
    tiles: z
      .array(tile)
      .length(ids.length)
      .refine(
        (items) =>
          new Set(items.map((item) => item.id)).size === ids.length &&
          items.some((item) => !item.hidden),
      ),
  });
}

// Only the display and input defaults are shared between devices.
export const accountingSchema = z.strictObject({
  currency: z.enum(["TWD", "USD", "JPY", "HKD"]),
  settlementDay: z.int().min(1).max(28),
  monthlyBudget: z.number().min(0).max(500000),
  alertThreshold: z.int().min(50).max(100),
  monthEndReminder: z.boolean(),
});
export const calendarSchema = z.strictObject({
  weekStart: z.enum(["sun", "mon"]),
  showWeekends: z.boolean(),
  density: z.enum(["compact", "comfortable"]),
  startHour: z.int().min(0).max(10),
  endHour: z.int().min(17).max(23),
  notificationChannel: z.enum(["push", "email", "both", "in-app"]),
  advanceMinutes: z.int().min(0).max(60),
  instantChangeAlert: z.boolean(),
  weeklyDigest: z.boolean(),
});
const category = z.enum(["general", "family", "outing", "chores", "anniversary"]);
export const preferences = z
  .strictObject({
    theme: z.enum(["system", "light", "dark"]),
    mode: z.enum(["expanded", "icon", "hidden"]),
    language: z.enum(["zh-Hant", "en"]),
    scale: z.enum(["sm", "md", "lg"]),
    timeFormat: z.enum(["12h", "24h"]),
    period: z.enum(["7", "14", "30", "cycle"]),
    plot: z.enum(["bars", "line"]),
    view: z.enum(["week", "month", "day"]),
    calendarPanel: z.boolean(),
    sidebarWidth: z.int().min(176).max(360),
    settingsWidth: z.int().min(176).max(320),
    calendarWidth: z.int().min(272).max(440),
    inspectorWidth: z.int().min(324).max(540),
    overviewLayout: board(overviewModules),
    systemLayout: board(systemModules),
    hiddenCategories: z
      .array(z.string().refine((value) => category.safeParse(value).success))
      .max(category.options.length)
      .refine((values) => values.length === new Set(values).size),
    colors: z.partialRecord(category, z.string().regex(/^#[a-fA-F0-9]{6}$/)),
    calendar: calendarSchema,
    accounting: accountingSchema,
  })
  .partial()
  .refine((values) => Object.keys(values).length > 0, { message: "請選擇要更新的偏好。" });
export type PreferencePatch = z.infer<typeof preferences>;
