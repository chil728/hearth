import { parseDate } from "@internationalized/date";
import type { LedgerEntry } from "@/components/ui";

// Fictional transactions for the opt-in preview. Never seed the personal ledger.
const sample: [number, string, string, number][] = [
  [0, "午餐", "餐飲", -185],
  [0, "捷運加值", "交通", -500],
  [1, "插畫稿費", "兼職", 3600],
  [1, "生鮮採買", "居家", -1280],
  [2, "電影票", "休閒", -620],
  [3, "咖啡豆", "餐飲", -450],
  [4, "專案獎金", "獎金", 2800],
  [4, "跑鞋", "購物", -2280],
  [5, "午餐", "餐飲", -190],
  [6, "書店", "休閒", -850],
  [7, "電費", "居家", -1680],
  [8, "晚餐", "餐飲", -970],
  [9, "攝影稿費", "兼職", 4600],
  [9, "高鐵票", "交通", -1490],
  [10, "日用品", "居家", -620],
  [11, "超市", "餐飲", -1180],
  [12, "家教費", "兼職", 2400],
  [12, "早餐", "餐飲", -135],
  [13, "展覽門票", "休閒", -540],
  [14, "外套", "購物", -1750],
  [15, "翻譯稿費", "兼職", 3900],
  [15, "晚餐", "餐飲", -880],
  [16, "加油", "交通", -1120],
  [17, "網路費", "居家", -799],
  [18, "聚餐", "餐飲", -1360],
  [19, "存款利息", "利息", 460],
  [20, "旅行用品", "購物", -2350],
  [21, "音樂會", "休閒", -1680],
  [22, "設計訂金", "兼職", 5200],
  [22, "捷運加值", "交通", -500],
  [23, "網球課", "休閒", -1200],
  [24, "晚餐", "餐飲", -640],
  [25, "家教費", "兼職", 3200],
  [25, "書架", "居家", -2150],
  [26, "蔬果", "餐飲", -478],
  [27, "火車票", "交通", -860],
  [28, "健身房月費", "休閒", -1280],
  [29, "攝影尾款", "兼職", 4800],
];

export function demoLedger(today: string): LedgerEntry[] {
  const end = parseDate(today);
  return sample.map(([days, title, category, amount], index) => ({
    id: `example-${index}`,
    date: end.subtract({ days }).toString(),
    kind: amount > 0 ? "income" : "expense",
    amount: Math.abs(amount),
    title,
    category,
  }));
}
