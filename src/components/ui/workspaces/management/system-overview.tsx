"use client";

import { systemModules } from "@/domain/boards";
import { type BoardEditor, ModuleBoard } from "../../patterns/module-board";
import { useState } from "react";
import { Button, Icon, IconButton } from "../../primitives/base";
import { Alert, Dialog, EmptyState } from "../../composites/feedback/feedback";
import { SegmentedControl } from "../../primitives/fields";
import { Disclosure } from "../../composites/layout/navigation";
import styles from "./system-overview.module.css";

type Archive = { kind: string; at: number; bytes: number | null; verified: boolean };
export type SystemOverviewProps = {
  editorLayout?: BoardEditor;
  status: null | {
    at: number;
    zone: string;
    mode: string | null;
    atlas: boolean;
    webStarted: number;
    dataBytes: number;
    indexBytes: number;
    freeBytes: number | null;
    next: number | null;
    due: boolean;
    ready: boolean;
    path: string | null;
    failure: number | null;
    records: Archive[];
    limits: { daily: number; manual: number };
  };
  error?: string;
};
const filters = [
  { value: "all", label: "全部" },
  { value: "daily", label: "自動" },
  { value: "manual", label: "手動" },
] as const;
function bytes(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  const index = Math.min(4, Math.max(0, Math.floor(Math.log(Math.max(1, value)) / Math.log(1024))));
  return `${(value / 1024 ** index).toLocaleString("zh-TW", { maximumFractionDigits: 1 })} ${["B", "KB", "MB", "GB", "TB"][index]}`;
}
function duration(delta: number) {
  const min = Math.max(0, Math.floor(delta / 60000));
  if (min < 1) return "不到 1 分鐘";
  if (min < 60) return `${min} 分鐘`;
  if (min < 1440) return `${Math.floor(min / 60)} 小時 ${min % 60} 分鐘`;
  return `${Math.floor(min / 1440)} 天 ${Math.floor((min % 1440) / 60)} 小時`;
}

export function SystemOverview({ status, error, editorLayout }: SystemOverviewProps) {
  const [filter, setFilter] = useState<"all" | "daily" | "manual">("all");
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<Archive | null>(null);
  if (!status) return <EmptyState error message={error ?? "無法取得主機狀態，請重新整理。"} />;
  const { mode, zone, records, limits } = status;
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const day = (at: number) => date.format(at).replaceAll("-", "/");
  const when = (at: number) =>
    day(at) === day(status.at) ? "今天" : day(at) === day(status.at + 86400000) ? "明天" : day(at);
  const latest = status.ready ? records.find((row) => row.verified) : undefined;
  const filtered = records.filter((row) => filter === "all" || row.kind === filter);
  const storage = status.dataBytes + status.indexBytes;
  const total = records.reduce((sum, row) => sum + (row.bytes ?? 0), 0);
  const kindName = (type: string) => (type === "daily" ? "自動" : "手動");
  const health =
    error ||
    (!status.ready
      ? "無法存取備份目錄或金鑰，請檢查主機設定。"
      : status.failure
        ? `上次備份失敗（${day(status.failure)} ${time.format(status.failure)}），請檢查磁碟與金鑰。`
        : records.some((row) => !row.verified)
          ? "有備份未通過驗證，請保留原檔並檢查磁碟和金鑰。"
          : null);
  return (
    <div className={styles.root}>
      {health && (
        <div className={styles.alert}>
          <Alert tone="danger">{health}</Alert>
        </div>
      )}
      <ModuleBoard
        modules={systemModules}
        editor={editorLayout}
        footer={<p className={styles.update}>狀態更新於 {time.format(status.at)}</p>}
        content={{
          schedule: (
            <div className={styles.summary}>
              <section>
                <h2>最近可用備份</h2>
                <strong>
                  {latest
                    ? `${when(latest.at)} ${time.format(latest.at)}`
                    : !status.ready
                      ? "—"
                      : records.length ? "未通過驗證" : "尚無備份"}
                </strong>
                {latest && (
                  <span className={styles.verified}>
                    <Icon name="check-circle-outline" size="sm" />
                    已驗證
                  </span>
                )}
              </section>
              <section>
                <h2>下次自動備份</h2>
                <strong>
                  {!status.ready ? "—" : !status.next
                    ? "未排程"
                    : status.due
                      ? "等待補備份"
                      : `${when(status.next)} ${time.format(status.next)}`}
                </strong>
                {status.ready && <span>{status.next ? "主機時間，每天 03:00" : "請啟動背景服務"}</span>}
              </section>
            </div>
          ),
          history: (
            <section className={styles.history}>
              <div className={styles.line}>
                <h2>備份紀錄</h2>
                {status.ready && records.length > 0 && (
                  <SegmentedControl
                    label="備份類型"
                    size="sm"
                    value={filter}
                    options={filters}
                    onChange={(next) => {
                      setFilter(next);
                      setExpanded(false);
                    }}
                  />
                )}
              </div>
              {filtered.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>建立時間</th>
                      <th>類型</th>
                      <th>檔案大小</th>
                      <th>驗證結果</th>
                      <th scope="col">詳情</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(expanded ? filtered : filtered.slice(0, 5)).map((row) => (
                      <tr key={row.at + row.kind}>
                        <td>
                          <time dateTime={new Date(row.at).toISOString()}>
                            {day(row.at)} <span>{time.format(row.at)}</span>
                          </time>
                        </td>
                        <td>{kindName(row.kind)}</td>
                        <td>{bytes(row.bytes)}</td>
                        <td>
                          <span className={row.verified ? styles.valid : styles.invalid}>
                            {row.verified ? "通過" : "失敗"}
                          </span>
                        </td>
                        <td>
                          <IconButton
                            size="sm"
                            label={`查看 ${day(row.at)} ${time.format(row.at)} ${kindName(row.kind)}備份詳情`}
                            icon="info-outline"
                            onClick={() => setDetail(row)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <EmptyState
                  size="sm"
                  error={!status.ready}
                  icon={status.ready ? "download" : undefined}
                  message={
                    !status.ready
                      ? "無法讀取備份紀錄。"
                      : !records.length
                        ? "尚無備份，請按「立即備份」建立第一份。"
                        : filter === "manual" ? "尚未執行手動備份。" : "尚無自動備份紀錄。"
                  }
                  action={status.ready && records.length > 0 && (
                    <Button size="sm" variant="outline" onClick={() => setFilter("all")}>
                      查看全部備份
                    </Button>
                  )}
                />
              )}
              {filtered.length > 5 && (
                <div className={styles.more}>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setExpanded((value) => !value)}
                  >
                    {expanded ? "收合紀錄" : `查看全部 ${filtered.length} 份`}
                  </Button>
                </div>
              )}
            </section>
          ),
          policy: (
            <section className={styles.policy}>
              <h2>備份設定</h2>
              <dl>
                <div>
                  <dt>儲存位置</dt>
                  <dd>{status.path ?? "—"}</dd>
                </div>
                <div>
                  <dt>保留份數</dt>
                  <dd>
                    自動 {limits.daily} 份，手動 {limits.manual} 份
                  </dd>
                </div>
                <div>
                  <dt>備份內容</dt>
                  <dd>空間、成員帳號與個人偏好</dd>
                </div>
              </dl>
              <Disclosure title="還原備份須知">
                <p>
                  還原需要備份檔和原主機的
                  backup.key。請將金鑰另存於安全位置，並依本機部署指南還原至全新資料庫。
                </p>
                <p>備份包含已儲存的個人收支與行程，不含登入工作階段。</p>
              </Disclosure>
            </section>
          ),
          services: (
            <section className={styles.info}>
              <h2>{systemModules.services.title}</h2>
              <dl>
                <div>
                  <dt>網站</dt>
                  <dd className={error ? undefined : styles.valid}>
                    {error ? "待確認" : "運行中"}
                  </dd>
                </div>
                <div>
                  <dt>{status.atlas ? "MongoDB Atlas" : "本機 MongoDB"}</dt>
                  <dd className={error ? undefined : styles.valid}>
                    {error ? "待確認" : "已連線"}
                  </dd>
                </div>
                <div>
                  <dt>啟動方式</dt>
                  <dd>
                    {mode === "boot"
                      ? "Windows 開機"
                      : mode === "login"
                        ? "使用者登入"
                        : mode === "manual"
                          ? "手動啟動"
                          : "未偵測到背景服務"}
                  </dd>
                </div>
                <div>
                  <dt>網站運行時間</dt>
                  <dd>{duration(status.at - status.webStarted)}</dd>
                </div>
              </dl>
            </section>
          ),
          database: (
            <section className={styles.info}>
              <h2>資料庫空間</h2>
              <strong className={styles.total}>{bytes(storage)}</strong>
              {storage > 0 && (
                <div className={styles.bar} aria-hidden="true">
                  <span
                    className={styles.barFill}
                    style={{ width: `${(100 * status.dataBytes) / storage}%` }}
                  />
                </div>
              )}
              <dl>
                <div>
                  <dt className={styles.data}>資料</dt>
                  <dd>{bytes(status.dataBytes)}</dd>
                </div>
                <div>
                  <dt className={styles.index}>索引</dt>
                  <dd>{bytes(status.indexBytes)}</dd>
                </div>
              </dl>
            </section>
          ),
          disk: (
            <section className={styles.info}>
              <h2>備份磁碟</h2>
              <dl>
                <div>
                  <dt>備份總大小</dt>
                  <dd>
                    {status.ready && records.every((row) => row.verified) ? bytes(total) : "—"}
                  </dd>
                </div>
                <div>
                  <dt>可用空間</dt>
                  <dd>{bytes(status.freeBytes)}</dd>
                </div>
              </dl>
            </section>
          ),
        }}
      />
      <Dialog title="備份詳情" open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <div className={styles.detail}>
            <p>
              {status.path}\\hearth-{detail.kind}-{detail.at}.hearth
            </p>
            <p>
              {kindName(detail.kind)}備份，{day(detail.at)} {time.format(detail.at)}
            </p>
            <p>
              {detail.verified
                ? "已驗證加密檔可解密，並包含空間與帳號資料。"
                : "無法驗證這份備份，請勿用於還原。"}
            </p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
