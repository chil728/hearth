"use client";

import { useEffect, useState, useRef } from "react";
import {
  useToast,
  type CalendarEvent,
  type LedgerEntry,
  type SettingsCalendarPrefs,
  type SettingsAccountingPrefs,
} from "@/components/ui";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "@/features/workspace/defaults";
import type { Snapshot } from "@/server/services/workspace";
import { accountingSchema, calendarSchema, type PreferencePatch } from "@/domain/preferences";
import { rememberAppearance } from "@/features/workspace/appearance";
import type { Mutation } from "@/server/db/schema";

async function request(path: "workspace" | "session", options?: RequestInit) {
  const response = await fetch(`/api/${path}`, { cache: "no-store", ...options });
  if (response.status === 401) {
    window.location.replace("/login");
    throw new Error("請重新登入。");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || "無法確認是否已儲存，請重新整理後檢查。");
  return result;
}

// Keep quick changes ordered even when navigating between pages.
let writes = Promise.resolve();
// A continuous color drag previews every frame but writes only the latest swatch.
let pendingColors: Mutation | undefined;
function patch(id: string, change: Mutation) {
  const color =
    change.type === "preferences" &&
    !!change.preferences.colors &&
    Object.keys(change.preferences).length === 1;
  if (color) pendingColors = change;
  const job = writes.then(async () => {
    if (color) {
      if (pendingColors !== change) return;
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (pendingColors !== change) return;
      pendingColors = undefined;
    }
    return request("workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Hearth-User": id },
      body: JSON.stringify(change),
      keepalive: change.type !== "records",
    });
  });
  writes = job.then(
    () => {},
    () => {},
  );
  return job;
}

async function load(signal: AbortSignal): Promise<Snapshot> {
  await writes;
  const data: Snapshot = await request("workspace", { signal });
  // Import only valid, account-specific preview preferences. Never upload records.
  const legacy: PreferencePatch = {};
  for (const key of ["accounting", "calendar"] as const) {
    if (data.preferences[key]) continue;
    try {
      const raw = localStorage.getItem(`hearth:preview:${data.profile.id}:${key}`);
      if (!raw) continue;
      if (key === "accounting") legacy.accounting = accountingSchema.parse(JSON.parse(raw));
      else legacy.calendar = calendarSchema.parse(JSON.parse(raw));
    } catch {
      /* Ignore unsupported browser data. */
    }
  }
  if (Object.keys(legacy).length && !signal.aborted) {
    await patch(data.profile.id, { type: "preferences", preferences: legacy });
    Object.assign(data.preferences, legacy);
  }
  return data;
}

// Old browser records are imported only after the account owner confirms.
function browserRecords(id: string) {
  const prefix = `hearth:preview:${id}:`;
  const keys = ["events", "ledger:TWD", "ledger:HKD", "ledger:JPY", "ledger:USD"];
  return keys.flatMap((scope) => {
    const key = prefix + scope;
    const raw = localStorage.getItem(key);
    return raw && raw !== "[]" ? [{ scope, key, raw }] : [];
  });
}

export function useWorkspace(page: "overview" | "calendar" | "settings" | "system" = "overview") {
  const [data, setData] = useState<Snapshot>();
  const [error, setError] = useState(false);
  const busy = useRef(false);
  const confirmed = useRef<Snapshot["preferences"] | undefined>(undefined);
  const { toast, notify } = useToast();
  useEffect(() => {
    const abort = new AbortController();
    load(abort.signal)
      .then((next) => {
        if (!abort.signal.aborted) {
          confirmed.current = next.preferences;
          setData(next);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, []);
  // Undo callbacks can outlive the render that deleted the event.
  const latestData = useRef(data);
  useEffect(() => { latestData.current = data; }, [data]);
  const id = data?.profile.id;
  const sequence = useRef(0);

  const theme = data?.preferences.theme;
  const scale = data?.preferences.scale;
  useEffect(() => {
    if (theme && scale) rememberAppearance(theme, scale);
  }, [theme, scale]);
  useEffect(() => {
    if (!id) return;
    // Recheck sessions when a page is restored or another tab has changed accounts.
    const refresh = async () => {
      if (document.hidden || busy.current) return;
      try {
        const current = sequence.current;
        await writes;
        const latest: Snapshot = await request("workspace");
        if (latest.profile.id !== id) window.location.reload();
        else if (current === sequence.current && !busy.current) {
          confirmed.current = latest.preferences;
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  records: latest.records,
                  recordVersion: latest.recordVersion,
                  applications: latest.applications,
                  members: latest.members,
                  preferences: latest.preferences,
                  sessions: latest.sessions,
                }
              : prev,
          );
        }
      } catch {
        // The request helper redirects expired sessions. Keep open drafts during a network outage.
      }
    };
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id]);
  const accounting: SettingsAccountingPrefs =
    data?.preferences.accounting ?? initialSettingsAccountingPrefs;
  const calendar: SettingsCalendarPrefs =
    data?.preferences.calendar ?? initialSettingsCalendarPrefs;
  const [legacy, setLegacy] = useState(false);
  useEffect(() => {
    if (id && page === "overview") {
      try {
        setLegacy(browserRecords(id).length > 0);
      } catch {
        /* Browser storage is optional. */
      }
    }
  }, [id, page]);
  if (!data) return { error };
  const { records, recordVersion } = data;
  const currency = accounting.currency;
  const events: CalendarEvent[] = records.events;
  const entries: LedgerEntry[] = records.ledger[currency] ?? [];
  const { profile, preferences, home, members } = data;
  async function save(change: Mutation) {
    if (busy.current) {
      notify("正在儲存上一筆變更，請稍後再試。", "info");
      return false;
    }
    sequence.current++;
    busy.current = true;
    try {
      await patch(profile.id, change);
      await writes;
      const next: Snapshot = await request("workspace");
      if (next.profile.id !== profile.id) {
        window.location.reload();
        return false;
      }
      setData((prev) => (prev ? { ...next, preferences: prev.preferences } : next));
      return true;
    } catch (err) {
      notify(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "無法確認是否已儲存，請重新整理後檢查。",
        "danger",
      );
      return false;
    } finally {
      busy.current = false;
    }
  }
  async function savePrefs(changes: PreferencePatch) {
    sequence.current++;
    setData((prev) =>
      prev ? { ...prev, preferences: { ...prev.preferences, ...changes } } : prev,
    );
    try {
      const saved = await patch(profile.id, { type: "preferences", preferences: changes });
      if (saved) confirmed.current = { ...(confirmed.current ?? preferences), ...changes };
      return true;
    } catch {
      notify("偏好未能儲存，請檢查連線後重試。", "danger");
      const recovery = sequence.current;
      await writes;
      try {
        const server: Snapshot = await request("workspace");
        if (server.profile.id === profile.id && recovery === sequence.current) {
          confirmed.current = server.preferences;
          setData((prev) => (prev ? { ...prev, preferences: server.preferences } : prev));
        }
      } catch {
        if (recovery === sequence.current)
          setData((prev) =>
            prev ? { ...prev, preferences: confirmed.current ?? preferences } : prev,
          );
      }
      return false;
    }
  }
  const shell = {
    homeHref: "/welcome",
    user: profile,
    sidebarWidth: preferences.sidebarWidth,
    onSidebarWidthChange: (sidebarWidth: number) => savePrefs({ sidebarWidth }),
    theme: preferences.theme,
    mode: preferences.mode,
    scale: preferences.scale,
    language: preferences.language,
    onThemeChange: (theme: typeof preferences.theme) => savePrefs({ theme }),
    onModeChange: (mode: typeof preferences.mode) => savePrefs({ mode }),
    onLanguageChange: (language: typeof preferences.language) => savePrefs({ language }),
    onScaleChange: (scale: typeof preferences.scale) => savePrefs({ scale }),
    onLogout: async () => {
      try {
        await writes;
        await request("session", { method: "DELETE" });
        window.location.replace("/login");
      } catch {
        notify("登出失敗，請再試一次。", "danger");
      }
    },
  };
  return {
    error,
    data,
    profile,
    preferences,
    home,
    members,
    entries,
    events,
    shell,
    toast,
    notify,
    save,
    savePrefs,
    calendar,
    accounting,
    legacy,
    async importLegacy() {
      try {
        const source = browserRecords(profile.id);
        const next = structuredClone(records);
        for (const { scope, raw } of source) {
          const currency = scope.slice(7) as keyof typeof next.ledger;
          if (scope !== "events") next.ledger[currency] ??= [];
          const list = scope === "events" ? next.events : (next.ledger[currency] ?? []);
          const ids = new Set(list.map((item) => item.id));
          for (const row of JSON.parse(raw)) {
            if (ids.has(row.id)) throw new Error("duplicate");
            ids.add(row.id);
            list.push(row);
          }
        }
        if (!(await save({ type: "records", records: next, version: recordVersion }))) return false;
        for (const { key, raw } of source)
          if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
        setLegacy(browserRecords(profile.id).length > 0);
        return true;
      } catch {
        notify("舊紀錄格式不符或有重複，已保留瀏覽器資料。", "danger");
        return false;
      }
    },
    saveEntries: (rows: LedgerEntry[]) =>
      save({
        type: "records",
        version: recordVersion,
        records: { ...records, ledger: { ...records.ledger, [currency]: rows } },
      }),
    saveEvents: (update: (events: CalendarEvent[]) => CalendarEvent[]) => {
      const current = latestData.current ?? data;
      return save({
        type: "records",
        version: current.recordVersion,
        records: { ...current.records, events: update(current.records.events) },
      });
    },
  };
}

export function useClock(timeZone?: string) {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
    };
  }, []);
  if (!now) return null;
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return { date, time };
}
