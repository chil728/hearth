import { parseDate } from "@internationalized/date";

export const categories = {
  income: ["薪資", "獎金", "兼職", "利息", "其他收入"],
  expense: ["餐飲", "交通", "居家", "購物", "休閒", "其他支出"],
};

export type Entry = {
  id: string;
  date: string;
  title: string;
  kind: keyof typeof categories;
  category: string;
  amount: number;
};

export function shortDate(iso: string) {
  const date = parseDate(iso);
  return `${date.month}/${date.day}`;
}

export function summarize(
  entries: readonly Entry[],
  today: string,
  period: string,
  settlementDay: number,
) {
  const end = parseDate(today);
  const cycle = end
    .set({ day: settlementDay })
    .subtract({ months: end.day < settlementDay ? 1 : 0 });
  const start = period === "cycle" ? cycle : end.subtract({ days: Number(period) - 1 });
  const days = end.compare(start) + 1;
  const daily = Array.from({ length: days }, (_, i) => {
    const date = start.add({ days: i }).toString();
    return { date, label: shortDate(date), income: 0, expense: 0 };
  });
  const byDate = new Map(daily.map((row) => [row.date, row]));
  const totals = { income: 0, expense: 0 };
  const counts = { income: 0, expense: 0 };
  const spending = new Map<string, number>();
  const rows = entries
    .filter((entry) => byDate.has(entry.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const entry of rows) {
    const day = byDate.get(entry.date);
    if (!day) continue;
    const cents = Math.round(entry.amount * 100);
    day[entry.kind] += cents;
    totals[entry.kind] += cents;
    counts[entry.kind]++;
    if (entry.kind === "expense") {
      spending.set(entry.category, (spending.get(entry.category) ?? 0) + cents);
    }
  }
  let balance = 0;
  const trend = daily.map(({ label, income, expense }) => {
    balance += income - expense;
    return { label, value: income / 100, comparison: expense / 100, balance: balance / 100 };
  });
  const breakdown = Array.from(spending, ([label, cents]) => ({ label, value: cents / 100 })).sort(
    (a, b) => b.value - a.value,
  );
  return {
    rows,
    counts,
    trend,
    breakdown,
    start: start.toString(),
    income: totals.income / 100,
    expense: totals.expense / 100,
    balance: balance / 100,
  };
}
