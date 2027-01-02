"use client";

import { systemModules } from "@/domain/boards";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  WorkspaceShell,
  PageStatus,
  useBoardEditor,
  Button,
  EmptyState,
  Skeleton,
  SystemOverview,
} from "@/components/ui";
import type { SystemSnapshot } from "@/server/services/system";
import { navigation } from "@/features/workspace/navigation";
import { leaveWorkspace, useWorkspace } from "@/features/workspace/use-workspace";

export function SystemView() {
  const state = useWorkspace("system");
  if (state.error) return <PageStatus title="無法載入系統管理" message="請檢查網路連線後再試一次。" />;
  if (!state.data) return <PageStatus title="正在載入系統管理" skeleton="summary" />;
  if (state.profile.role !== "管理員") return <PageStatus code={403} />;
  return <AdminView key={state.profile.id} state={state} />;
}

type AdminState = Extract<ReturnType<typeof useWorkspace>, { data: object }>;
type Activity = "load" | "backup" | "verify";

class Unavailable extends Error {}

function hasNewBackup(previous: SystemSnapshot, next: SystemSnapshot) {
  return next.records.some(
    (record) =>
      record.kind === "manual" &&
      record.verified &&
      record.at >= previous.at &&
      !previous.records.some((old) => old.kind === "manual" && old.at === record.at),
  );
}

function AdminView({ state }: { state: AdminState }) {
  const { profile, preferences, shell, notify } = state;
  const account = profile.id;
  const board = useBoardEditor(
    systemModules,
    preferences.systemLayout,
    async (systemLayout) => state.savePrefs({ systemLayout }),
    shell.draftScope,
  );
  const [data, setData] = useState<SystemSnapshot>();
  const [error, setError] = useState("");
  const [stale, setStale] = useState<"offline" | "unavailable" | null>(null);
  const [busy, setBusy] = useState<Activity | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [denied, setDenied] = useState(false);
  const active = useRef<AbortController | null>(null);
  const pending = useRef<SystemSnapshot | null>(null);

  const refresh = useCallback(
    async (backup?: SystemSnapshot) => {
      if (denied || active.current || (backup && pending.current)) return;
      const job = new AbortController();
      active.current = job;
      setBusy(backup ? "backup" : pending.current ? "verify" : "load");

      async function request(action: "load" | "backup"): Promise<SystemSnapshot | undefined> {
        const response = await fetch("/api/system", {
          method: action === "backup" ? "POST" : "GET",
          cache: "no-store",
          signal: AbortSignal.any([job.signal, AbortSignal.timeout(action === "backup" ? 60000 : 15000)]),
          headers: { "X-Hearth-User": account, "X-Hearth-Action": action },
        });
        if (job.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          pending.current = null;
          setData(undefined);
          setDenied(true);
          if (response.status === 401) leaveWorkspace();
          return;
        }
        const payload = await response.json().catch(() => null);
        if (job.signal.aborted) return;
        if (action === "backup" && response.status >= 400 && response.status < 500) {
          pending.current = null;
          setError(payload?.error || "主機拒絕備份，請更新狀態後再試。");
          return;
        }
        if (
          !response.ok ||
          !Number.isFinite(payload?.at) ||
          !Array.isArray(payload.records) ||
          typeof payload.ready !== "boolean" ||
          !payload.limits ||
          !payload.zone
        ) {
          throw new Unavailable();
        }
        return payload;
      }

      try {
        let written: SystemSnapshot | undefined;
        if (backup) {
          pending.current = backup;
          setError("");
          // A timeout or 5xx may follow the final rename. Only retry the read.
          written = await request("backup").catch(() => undefined);
          if (job.signal.aborted || !pending.current) return;
          if (written) setData(written);
          setBusy("verify");
        }
        const next = await request("load");
        if (!next || job.signal.aborted) return;
        const snapshot = written && written.at > next.at ? written : next;
        setData(snapshot);
        setStale(null);
        setError("");
        const previous = pending.current;
        if (!previous) return;
        const failed = snapshot.failure != null && snapshot.failure !== previous.failure;
        if (snapshot.ready && !failed && hasNewBackup(previous, snapshot)) {
          notify("新的手動備份已通過驗證。", "success");
        } else if (!snapshot.ready || (!failed && backup)) {
          // A write may still be running during the first read after a lost response.
          setUncertain(true);
          return;
        } else if (!failed) {
          setError("未找到新的手動備份，請確認主機已停止備份再試。");
        }
        pending.current = null;
        setUncertain(false);
      } catch (reason) {
        if (!job.signal.aborted) {
          setStale(reason instanceof Unavailable ? "unavailable" : "offline");
          setUncertain(!!pending.current);
        }
      } finally {
        if (active.current === job) {
          active.current = null;
          setBusy(null);
        }
      }
    },
    [account, denied, notify],
  );

  useEffect(() => {
    if (denied) return;
    void refresh();
    const tick = () => {
      if (!document.hidden) void refresh();
    };
    const disconnect = () => setStale("offline");
    const timer = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("offline", disconnect);
    window.addEventListener("online", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("online", tick);
      window.removeEventListener("pageshow", tick);
      active.current?.abort();
      active.current = null;
    };
  }, [denied, refresh]);

  if (denied) return <PageStatus code={403} />;
  return (
    <WorkspaceShell
      {...shell}
      current="/system"
      items={navigation(preferences.language, profile.role)}
      title={preferences.language === "en" ? "System" : "系統管理"}
      actions={data && board.actions}
      focused={board.editing}
    >
      {data ? (
        <SystemOverview
          editorLayout={board}
          status={data}
          error={error}
          stale={stale}
          uncertain={uncertain}
          busy={busy}
          onRefresh={() => refresh()}
          onBackup={() => refresh(data)}
        />
      ) : stale && !busy ? (
        <EmptyState
          error
          message={
            stale === "offline" ? "無法連線至主機，請檢查網路連線。" : "無法讀取系統狀態，請稍後重試。"
          }
          action={<Button onClick={() => refresh()}>重試</Button>}
        />
      ) : (
        <Skeleton variant="summary" label="載入系統狀態" />
      )}
      {state.toast}
    </WorkspaceShell>
  );
}
