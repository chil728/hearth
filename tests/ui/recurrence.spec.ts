import { expect, test } from "@playwright/test";
import type { CalendarEvent } from "../../src/components/ui";
import { nextOccurrence, occursOn } from "../../src/components/ui/workspaces/recurrence";

const event: CalendarEvent = {
  id: "morning", title: "晨跑", date: "2026-12-28", startTime: "07:00", endTime: "08:00",
  categoryId: "general", participantIds: [],
};

test("週期以原始日期為準，總覽保留進行中行程並找到下一次", () => {
  const weekly = { ...event, repeat: "weekly" } as const;
  expect(occursOn(weekly, "2026-12-21")).toBe(false);
  expect(occursOn(weekly, "2027-01-04")).toBe(true);
  expect(nextOccurrence(weekly, "2027-01-04", "07:30")[0].date).toBe("2027-01-04");
  expect(nextOccurrence(weekly, "2027-01-04", "08:00")[0].date).toBe("2027-01-11");
  expect(nextOccurrence(event, "2027-01-04", "07:30")).toEqual([]);
  expect(nextOccurrence({ ...event, repeat: "daily" }, "2027-01-01", "18:00")[0].date).toBe("2027-01-02");
  expect(nextOccurrence({ ...event, date: "2028-01-31", repeat: "monthly" }, "2028-02-01", "10:00")[0].date).toBe("2028-03-31");
});

test("自訂間隔、星期和月份日期可跨年", () => {
  const repeating = { ...event, repeat: "custom" } as const;
  const interval = { ...repeating, customRepeat: { kind: "interval", interval: 3 } } as const;
  expect(occursOn(interval, "2026-12-31")).toBe(true);
  expect(nextOccurrence(interval, "2027-01-01", "06:00")[0].date).toBe("2027-01-03");
  const weekdays = { ...repeating, customRepeat: { kind: "weekdays", weekdays: [3, 5] } } as const;
  expect(nextOccurrence(weekdays, "2026-12-30", "09:00")[0].date).toBe("2027-01-01");
  const days = { ...repeating, customRepeat: { kind: "monthday", days: [1, 15] } } as const;
  expect(nextOccurrence(days, "2026-12-31", "09:00")[0].date).toBe("2027-01-01");
  expect(occursOn(days, "2027-01-15")).toBe(true);
});
