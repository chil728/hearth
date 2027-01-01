import { requireLogin } from "@/server/auth/session";
import { parseDate } from "@internationalized/date";
import type { Metadata } from "next";
import { CalendarView } from "./calendar-view";

export const metadata: Metadata = {
  title: "行事曆 | Hearth",
};

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  await requireLogin();
  const { date, new: create } = await searchParams;
  let initialDate: string | undefined;
  if (typeof date === "string") {
    try {
      initialDate = parseDate(date).toString();
    } catch {
      // Invalid links open today.
    }
  }
  return (
    <CalendarView
      key={`${initialDate}-${create === "1"}`}
      create={create === "1"}
      initialDate={initialDate}
    />
  );
}
