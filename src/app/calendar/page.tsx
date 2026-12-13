import type { Metadata } from "next";
import { CalendarView } from "./calendar-view";

export const metadata: Metadata = {
  title: "行事曆 | Hearth",
};

export default function CalendarPage() {
  return <CalendarView />;
}
