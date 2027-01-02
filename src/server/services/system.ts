import { statfs } from "node:fs/promises";
import { ApiError } from "../http";
import { authorize, throttle } from "../auth/session";
import { connection } from "../db/database";
import { isAtlasClient } from "../db/mongo.mjs";
import {
  backupStatus,
  createBackup,
  BackupBusy,
  dailySlot,
  nextSlot,
  readState,
} from "./backups.mjs";

async function administrator() {
  const { user } = await authorize();
  if (user.role !== "管理員") throw new ApiError(403, "只有管理員能查看系統狀態。");
  return user;
}

async function snapshot() {
  const db = connection();
  const stats = await db.command({ dbStats: 1 });
  const backup = backupStatus();
  const target = backup.path ? await statfs(backup.path).catch(() => null) : null;
  const host = readState("host.json");
  const at = Date.now();
  const active = typeof host?.at === "number" && at - host.at >= 0 && at - host.at < 75000;
  const mode = active && ["boot", "login", "manual"].includes(host.mode) ? String(host.mode) : null;
  const lastDaily = backup.records.find((row) => row.kind === "daily" && row.verified);
  return {
    at,
    mode,
    atlas: isAtlasClient(db.client),
    webStarted: Math.round(at - process.uptime() * 1000),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    dataBytes: Number(stats.storageSize),
    indexBytes: Number(stats.indexSize),
    freeBytes: target ? target.bavail * target.bsize : null,
    next: mode ? nextSlot().getTime() : null,
    due: !lastDaily || lastDaily.at < dailySlot().getTime(),
    ...backup,
  };
}
export type SystemSnapshot = Awaited<ReturnType<typeof snapshot>>;

export async function readSystem(req: Request) {
  const user = await administrator();
  const expected = req.headers.get("x-hearth-user");
  if (expected && expected !== user._id)
    throw new ApiError(401, "登入帳號已變更，請重新登入。");
  return snapshot();
}

export async function manualBackup(req: Request) {
  const user = await administrator();
  if (req.headers.get("x-hearth-user") !== user._id)
    throw new ApiError(401, "登入帳號已變更，請重新登入。");
  if (req.headers.get("x-hearth-action") !== "backup")
    throw new ApiError(400, "請使用系統管理頁面執行備份。");
  await throttle(`backup:${user._id}`, 5);
  try {
    await createBackup(connection(), "manual");
  } catch (err) {
    if (err instanceof BackupBusy) throw new ApiError(409, "已有備份正在執行，請稍後再試。");
    throw new ApiError(503, "無法完成備份，請檢查備份磁碟、可用空間與金鑰。");
  }
  return snapshot();
}
