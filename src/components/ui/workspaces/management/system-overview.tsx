"use client";

import { ConfirmDialog } from "../../patterns/actions";
import { systemModules } from "@/domain/boards";
import { type BoardEditor, ModuleBoard } from "../../patterns/module-board";
import { useRef, useState } from "react";
import { Button, Icon, IconButton } from "../../primitives/base";
import { Alert, Dialog, EmptyState } from "../../composites/feedback/feedback";
import { SegmentedControl } from "../../primitives/fields";
import { DropdownMenu } from "../../composites/forms/pickers";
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
    dataBytes: number | null;
    indexBytes: number | null;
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
  stale?: "offline" | "unavailable" | null;
  uncertain?: boolean;
  busy?: "load" | "backup" | "verify" | null;
  onRefresh?: () => void;
  onBackup?: () => void;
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
  if (!Number.isFinite(delta) || delta < 0) return "—";
  const min = Math.max(0, Math.floor(delta / 60000));
  if (min < 1) return "不到 1 分鐘";
  if (min < 60) return `${min} 分鐘`;
  if (min < 1440) return `${Math.floor(min / 60)} 小時${min % 60 ? ` ${min % 60} 分鐘` : ""}`;
  const hours = Math.floor((min % 1440) / 60);
  return `${Math.floor(min / 1440)} 天${hours ? ` ${hours} 小時` : ""}`;
}

export function SystemOverview({
  status,
  error,
  editorLayout,
  stale,
  uncertain,
  busy,
  onRefresh,
  onBackup,
}: SystemOverviewProps) {
  const [filter, setFilter] = useState<"all" | "daily" | "manual">("all");
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<Pick<Archive, "kind" | "at"> | null>(null);
  const historyTitle = useRef<HTMLHeadingElement>(null);
  function filterBy(value: string) {
    const option = filters.find((item) => item.value === value);
    if (!option) return;
    setFilter(option.value);
    setExpanded(false);
  }
  if (!status) return <EmptyState error message={error ?? "無法取得主機狀態，請重新整理。"} />;
  const { mode, zone, records, limits } = status;
  const detail = selected && records.find((row) => row.at === selected.at && row.kind === selected.kind);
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
  const when = (at: number) => (
    <time dateTime={new Date(at).toISOString()}>
      <span>{!stale && day(at) === day(status.at) ? "今天" : day(at)}</span> <span>{time.format(at)}</span>
    </time>
  );
  const latest = status.ready ? records.find((row) => row.verified) : undefined;
  const filtered = records.filter((row) => filter === "all" || row.kind === filter);
  const storage =
    status.dataBytes == null || status.indexBytes == null ? null : status.dataBytes + status.indexBytes;
  const total =
    status.ready && records.every((row) => row.verified && row.bytes != null)
      ? records.reduce((sum, row) => sum + Number(row.bytes), 0)
      : null;
  const kindName = (type: string) => (type === "daily" ? "自動" : "手動");
  const health = !status.ready
    ? "無法存取備份目錄或金鑰，請檢查主機設定。"
    : status.failure
      ? `上次備份失敗（${day(status.failure)} ${time.format(status.failure)}），請檢查磁碟與金鑰。`
      : records.some((row) => !row.verified)
        ? "有備份未通過驗證，請保留原檔並檢查磁碟和金鑰。"
        : null;
  const staleReason = stale === "offline" ? "無法連線至主機" : "無法更新系統狀態";
  const warning = stale
    ? uncertain
      ? `${staleReason}，備份結果待確認。請稍後更新紀錄。`
      : `${staleReason}，顯示上次讀取的資料。`
    : uncertain && status.ready
      ? "備份結果待確認，請稍後更新紀錄。"
      : null;
  const message = warning || error || health;
  const checking = busy === "verify";
  const writing = busy === "backup";
  const backupDisabled = !!busy || !!stale || uncertain || !status.ready || (!!records.length && !latest);
  const toolbar = (
    <div className={styles.toolbar}>
      <div className={styles.update}>
        <span>
          最後更新{" "}
          <time dateTime={new Date(status.at).toISOString()}>
            {day(status.at)} {time.format(status.at)}
          </time>
        </span>
        {onRefresh && (
          <Button
            variant="ghost"
            size="sm"
            aria-label="更新系統狀態"
            disabled={!!busy}
            aria-busy={busy === "load"}
            onClick={onRefresh}
          >
            {busy === "load" ? "更新中" : "更新"}
          </Button>
        )}
      </div>
      {onBackup && (
        <Button
          disabled={backupDisabled}
          aria-busy={writing || checking}
          aria-haspopup="dialog"
          onClick={() => setConfirmBackup(true)}
        >
          {writing ? "備份中" : checking ? "核對中" : "立即備份"}
        </Button>
      )}
    </div>
  );
  const scheduleHidden = editorLayout?.layout.tiles.some((row) => row.id === "schedule" && row.hidden);
  return (
    <div className={styles.root}>
      {scheduleHidden && !editorLayout?.editing && <div className={styles.alert}>{toolbar}</div>}
      {message && (
        <div className={styles.alert}>
          <Alert tone={warning ? "warning" : "danger"}>{message}</Alert>
        </div>
      )}
      <div aria-busy={!!busy}>
        <ModuleBoard
          modules={systemModules}
          editor={editorLayout}
          content={{
            schedule: (
              <section className={styles.schedule}>
                <div className={styles.summary}>
                  <div className={styles.latest}>
                    <h2>最近可用備份</h2>
                    <strong>
                      {!status.ready ? "無法讀取" : latest ? when(latest.at) : records.length ? "未通過驗證" : "尚未備份"}
                    </strong>
                    {latest && (
                      <span className={styles.verified}>
                        <Icon name="check-circle-outline" size="sm" />
                        {kindName(latest.kind)}備份已驗證
                      </span>
                    )}
                  </div>
                  <div className={styles.next}>
                    <h2>下次自動備份</h2>
                    <strong className={!status.next || status.due ? styles.caution : undefined}>
                      {!status.next ? "未排程" : status.due ? "等待補備份" : when(status.next)}
                    </strong>
                    <span>{status.next ? `每天 03:00（${zone}）` : "請啟動背景服務"}</span>
                  </div>
                </div>
                {toolbar}
              </section>
            ),
            history: status.ready && (
              <section className={styles.history}>
                <div className={styles.line}>
                  <h2 ref={historyTitle} tabIndex={-1}>
                    備份紀錄
                  </h2>
                  {records.length > 0 && (
                    <>
                      <div className={styles.filters}>
                        <SegmentedControl
                          label="備份類型"
                          size="sm"
                          value={filter}
                          options={filters}
                          onChange={filterBy}
                        />
                      </div>
                      <div className={styles.filterMenu}>
                        <DropdownMenu
                          label={filters.find((item) => item.value === filter)?.label ?? "全部"}
                          ariaLabel="備份類型"
                          items={filters}
                          onAction={filterBy}
                        />
                      </div>
                    </>
                  )}
                </div>
                {filtered.length ? (
                  <table aria-label="備份紀錄">
                    <thead>
                      <tr>
                        <th scope="col">建立時間</th>
                        <th scope="col">類型</th>
                        <th scope="col" className={styles.size}>
                          檔案大小
                        </th>
                        <th scope="col">驗證</th>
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
                          <td className={styles.size}>{bytes(row.bytes)}</td>
                          <td>
                            <span className={row.verified ? styles.valid : styles.invalid}>
                              {row.verified ? "通過" : "失敗"}
                            </span>
                          </td>
                          <td>
                            <IconButton
                              label={`查看 ${day(row.at)} ${time.format(row.at)} ${kindName(row.kind)}備份詳情`}
                              icon="info-outline"
                              onClick={() => setSelected({ kind: row.kind, at: row.at })}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <EmptyState
                    size="sm"
                    message={!records.length ? "尚無備份" : `找不到${kindName(filter)}備份`}
                    action={
                      records.length > 0 && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            setFilter("all");
                            historyTitle.current?.focus();
                          }}
                        >
                          查看全部備份
                        </Button>
                      )
                    }
                  />
                )}
                {filtered.length > 5 && (
                  <div className={styles.more}>
                    <Button
                      variant="outline"
                      aria-expanded={expanded}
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
                <Disclosure title="備份設定">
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
                      <dd>空間、成員帳號、偏好、收支與行程</dd>
                    </div>
                  </dl>
                </Disclosure>
                <Disclosure title="還原備份">
                  <p>
                    請離線保管原主機的 <code>backup.key</code>，遺失後無法解密備份。
                    還原時請依本機部署指南，將已驗證的備份還原至全新資料庫。成員需重新登入。
                  </p>
                </Disclosure>
              </section>
            ),
            services: (
              <section className={styles.info}>
                <h2>{systemModules.services.title}</h2>
                <dl>
                  <div>
                    <dt>網站</dt>
                    <dd className={stale ? undefined : styles.valid}>運行中</dd>
                  </div>
                  <div>
                    <dt>{status.atlas ? "MongoDB Atlas" : "本機 MongoDB"}</dt>
                    <dd className={stale ? undefined : styles.valid}>已連線</dd>
                  </div>
                  <div>
                    <dt>啟動方式</dt>
                    <dd className={!mode ? styles.caution : undefined}>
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
                    <dd>{status.webStarted == null ? "—" : duration(status.at - status.webStarted)}</dd>
                  </div>
                </dl>
              </section>
            ),
            database: (
              <section className={styles.info}>
                <div className={styles.line}>
                  <h2>資料庫空間</h2>
                  <strong className={styles.total}>{bytes(storage)}</strong>
                </div>
                {storage != null && storage > 0 && status.dataBytes != null && (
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
            disk: (status.ready || status.freeBytes != null) && (
              <section className={styles.info}>
                <h2>備份磁碟</h2>
                <dl>
                  <div>
                    <dt>備份總大小</dt>
                    <dd>{bytes(total)}</dd>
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
      </div>
      <ConfirmDialog
        open={confirmBackup && !backupDisabled}
        title="建立手動備份？"
        message={`這份備份包含空間、所有成員的帳號、偏好、收支與行程。主機最多保留 ${limits.manual} 份手動備份。`}
        tone="info"
        confirmLabel="確認備份"
        onClose={() => setConfirmBackup(false)}
        onConfirm={() => {
          setConfirmBackup(false);
          if (!backupDisabled) onBackup?.();
        }}
      />
      <Dialog title="備份詳情" open={!!selected} onClose={() => setSelected(null)}>
        {detail && (
          <div className={styles.detail}>
            <dl>
              <div>
                <dt>建立時間</dt>
                <dd>
                  {day(detail.at)} {time.format(detail.at)}
                </dd>
              </div>
              <div>
                <dt>備份類型</dt>
                <dd>{kindName(detail.kind)}</dd>
              </div>
              <div>
                <dt>檔案大小</dt>
                <dd>{bytes(detail.bytes)}</dd>
              </div>
              <div>
                <dt>檔案位置</dt>
                <dd>
                  <code>
                    {status.path
                      ? `${status.path.replace(/[\\/]$/, "")}\\hearth-${detail.kind}-${detail.at}.hearth`
                      : "—"}
                  </code>
                </dd>
              </div>
            </dl>
            <p className={detail.verified ? styles.valid : styles.invalid}>
              {detail.verified ? "已通過解密與內容檢查。" : "未通過驗證，請勿用於還原。"}
            </p>
          </div>
        )}
        {selected && !detail && <EmptyState message="目前的備份紀錄中找不到這份檔案。" />}
      </Dialog>
    </div>
  );
}
