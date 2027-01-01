"use client";

import { systemModules } from "@/domain/boards";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  WorkspaceShell,
  PageStatus,
  useBoardEditor,
  Button,
  EmptyState,
  Loading,
  Stack,
  SystemOverview,
} from "@/components/ui";
import type { SystemSnapshot } from "@/server/services/system";
import { navigation } from "@/features/workspace/navigation";
import { useWorkspace } from "@/features/workspace/use-workspace";

export function SystemView() {
  const state = useWorkspace("system");
  const board = useBoardEditor(
    systemModules,
    state.preferences?.systemLayout,
    async (systemLayout) => state.savePrefs?.({ systemLayout }) ?? false,
  );
  const [data, setData] = useState<SystemSnapshot>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"load" | "backup" | null>(null);
  const notify = state.notify;
  const [denied, setDenied] = useState(false);
  const account = !denied && state.data?.profile.role === "管理員" ? state.data.profile.id : undefined;
  const active = useRef<AbortController | null>(null);

  const refresh = useCallback(
    async (action: "load" | "backup" = "load", silent = false) => {
      if (!account) return;
      if (active.current) {
        if (silent || action === "load") return;
        active.current.abort();
      }
      const job = new AbortController();
      active.current = job;
      if (!silent) setBusy(action);
      try {
        const response = await fetch("/api/system", {
          method: action === "backup" ? "POST" : "GET",
          cache: "no-store",
          signal: job.signal,
          headers: { "X-Hearth-User": account, "X-Hearth-Action": action },
        });
        if (response.status === 403) {
          setData(undefined);
          setDenied(true);
          return;
        }
        if (response.status === 401) {
          window.location.replace("/login");
          return;
        }
        const payload = await response.json();
        if (!response.ok) {
          setError(payload.error || "無法更新系統狀態。");
          return;
        }
        setData(payload);
        setError("");
        if (action === "backup") notify?.("備份已儲存並通過驗證。", "success");
      } catch {
        if (!job.signal.aborted) setError("無法確認最新狀態，請檢查連線並重新整理。");
      } finally {
        if (active.current === job) {
          active.current = null;
          setBusy(null);
        }
      }
    },
    [account, notify],
  );

  useEffect(() => {
    if (!account) return;
    void refresh();
    const tick = () => {
      if (!document.hidden) void refresh("load", true);
    };
    const timer = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      active.current?.abort();
      active.current = null;
    };
  }, [account, refresh]);

  if (state.error)
    return <PageStatus title="無法載入系統管理" message="請檢查網路連線後再試一次。" />;
  if (!state.data) return <PageStatus title="正在載入系統管理" />;
  const { shell, profile, preferences } = state;
  if (denied || profile.role !== "管理員") return <PageStatus code={403} />;
  return (
    <WorkspaceShell
      {...shell}
      current="/system"
      items={navigation(preferences.language, profile.role)}
      title={preferences.language === "en" ? "System" : "系統管理"}
      actions={
        <Stack direction="row" gap={8} align="center">
          {data && board.actions}
          {!board.editing && (
            <>
              <Button
                size="sm"
                variant="ghost"
                aria-label="更新系統狀態"
                disabled={!!busy}
                aria-busy={busy === "load"}
                onClick={() => refresh()}
              >
                {busy === "load" ? "更新中" : "更新"}
              </Button>
              <Button
                size="sm"
                disabled={!data?.ready || !!busy}
                aria-busy={busy === "backup"}
                onClick={() => refresh("backup")}
              >
                {busy === "backup" ? "備份中" : "立即備份"}
              </Button>
            </>
          )}
        </Stack>
      }
    >
      {data ? (
        <SystemOverview editorLayout={board} status={data} error={error} />
      ) : error && !busy ? (
        <EmptyState error message={error} action={<Button onClick={() => refresh()}>重試</Button>} />
      ) : (
        <Loading label="載入系統狀態" />
      )}
      {state.toast}
    </WorkspaceShell>
  );
}
