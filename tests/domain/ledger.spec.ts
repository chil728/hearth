import { expect, test } from "@playwright/test";
import { summarize, type Entry } from "../../src/domain/ledger";

const payment = (id: string, date: string, amount: number): Entry => ({
  id, date, amount, title: "午餐", kind: "expense", category: "餐飲",
});

test("結算日跨年時只納入當期至今天的收支", () => {
  const rows = [
    payment("previous", "2026-12-24", 300),
    payment("start", "2026-12-25", 70),
    payment("today", "2027-01-02", 30),
    payment("future", "2027-01-03", 50),
  ];
  const result = summarize(rows, "2027-01-02", "cycle", 25);
  expect(result.start).toBe("2026-12-25");
  expect(result.rows.map((row) => row.id)).toEqual(["today", "start"]);
  expect(result.expense).toBe(100);
});

test("每日趨勢和分類合計使用相同的分幣精度", () => {
  const rows = [payment("a", "2027-01-01", 0.1), payment("b", "2027-01-01", 0.2)];
  const result = summarize(rows, "2027-01-02", "2", 1);
  expect(result.breakdown).toEqual([{ label: "餐飲", value: 0.3 }]);
  expect(result.trend.map((day) => day.balance)).toEqual([-0.3, -0.3]);
  expect(result.balance).toBe(-0.3);
});
