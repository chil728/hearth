// Display metadata only. The saved layout never contains ledger or calendar records.
export const lanes = ["top", "left", "right", "bottom"] as const;
export type Lane = (typeof lanes)[number];
export type BoardTile = { id: string; lane: Lane; width: number; height: number; hidden: boolean };
export type BoardLayout = { split: number; tiles: BoardTile[] };
export type BoardModules = Record<string, { title: string; lane: Lane; hidden?: boolean }>;

export const overviewModules = {
  balance: { title: "收支摘要", lane: "left" },
  trend: { title: "每日收支", lane: "left" },
  records: { title: "收支明細", lane: "left" },
  calendar: { title: "月曆", lane: "right" },
  agenda: { title: "近期行程", lane: "right" },
  members: { title: "成員", lane: "right", hidden: true },
  categories: { title: "支出分類", lane: "right" },
} satisfies BoardModules;

export const systemModules = {
  schedule: { title: "備份時間", lane: "left" },
  history: { title: "備份紀錄", lane: "left" },
  policy: { title: "備份設定", lane: "left" },
  services: { title: "服務狀態", lane: "right" },
  database: { title: "資料庫空間", lane: "right" },
  disk: { title: "備份磁碟", lane: "right" },
} satisfies BoardModules;

export function initialBoard(modules: BoardModules): BoardLayout {
  return {
    split: 68,
    tiles: Object.entries(modules).map(([id, { lane, hidden = false }]) => ({
      id,
      lane,
      width: 100,
      height: 0,
      hidden,
    })),
  };
}
